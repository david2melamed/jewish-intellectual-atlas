#!/usr/bin/env python3
"""Fetch the public Wikidata / Wikipedia fields that the raw dump lacks.

raw/wikidata_rabbis.json only has labels, dates, one coordinate and boolean
teacher/student flags. This script retrieves, for the same QIDs (plus the people
Sefaria links to), the real P1066/P802 edges, named places, date precision,
sitelinks, aliases, notable works and English Wikipedia intros.

Output: pipeline/cache/*.json (build_data.py reads only these, so builds are
offline and reproducible). Re-run with --force to refresh.
"""
import json, os, re, sys, time, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, "cache")
RAW = os.environ.get("ATLAS_RAW", "/workspace/torah-atlas/raw")
UA = "atlas-data-pipeline/1.0 (python-urllib)"
FORCE = "--force" in sys.argv
os.makedirs(CACHE, exist_ok=True)


def api(host, params, tries=7):
    params = dict(params, format="json", formatversion="2")
    data = urllib.parse.urlencode(params).encode()
    for i in range(tries):
        try:
            req = urllib.request.Request(f"https://{host}/w/api.php", data=data, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=90) as r:
                j = json.load(r)
            if "error" in j:
                raise RuntimeError(j["error"].get("code"))
            return j
        except Exception as e:
            err = e
            wait = 3 * (i + 1)
            if isinstance(e, urllib.error.HTTPError) and e.headers.get("Retry-After", "").isdigit():
                wait = max(wait, int(e.headers["Retry-After"]))
            time.sleep(min(wait, 60))
    raise RuntimeError(f"{host} failed: {err}")


def chunks(xs, n):
    xs = list(xs)
    return [xs[i:i + n] for i in range(0, len(xs), n)]


def save(name, obj):
    with open(os.path.join(CACHE, name), "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"), sort_keys=True)


def load(name):
    p = os.path.join(CACHE, name)
    return json.load(open(p, encoding="utf-8")) if os.path.exists(p) and not FORCE else None


def val(st):
    s = st.get("mainsnak", {})
    return s["datavalue"]["value"] if s.get("snaktype") == "value" else None


def best(claims, p):
    sts = [s for s in claims.get(p, []) if s.get("rank") != "deprecated" and val(s) is not None]
    pref = [s for s in sts if s["rank"] == "preferred"]
    return pref or sts


def compact(e):
    c = e.get("claims", {})
    out = {}
    for l in ("en", "he"):
        out[l] = (e.get("labels", {}).get(l) or {}).get("value")
        out["d" + l] = (e.get("descriptions", {}).get(l) or {}).get("value")
        out["a" + l] = [a["value"] for a in e.get("aliases", {}).get(l, [])][:12]
    for k, p in dict(teachers="P1066", students="P802", birthPlace="P19", deathPlace="P20", work="P937",
                     residence="P551", works="P800", inst="P31", occ="P106", rel="P140", country="P17").items():
        # teacher/student lists keep every non-deprecated statement
        src = [s for s in c.get(p, []) if s.get("rank") != "deprecated" and val(s)] if k in ("teachers", "students") else best(c, p)
        out[k] = [val(s)["id"] for s in src if isinstance(val(s), dict) and "id" in val(s)]
    for k, p in dict(born="P569", died="P570", fl="P1317").items():
        out[k] = [[v["time"], v["precision"]] for v in map(val, best(c, p))]
    out["coord"] = [[v["latitude"], v["longitude"]] for v in map(val, best(c, "P625")) if v.get("globe", "").endswith("/Q2")][:1]
    sl = e.get("sitelinks", {})
    out["enwiki"] = sl.get("enwiki", {}).get("title")
    out["hewiki"] = sl.get("hewiki", {}).get("title")
    out["nlinks"] = sum(1 for k in sl if k.endswith("wiki") and k not in ("commonswiki", "specieswiki"))
    return {k: v for k, v in out.items() if v not in (None, [], "")}


def entities(qids):
    """Fetch entities, checkpointing so an interrupted run resumes."""
    part = os.path.join(CACHE, "entities.partial.json")
    allres = json.load(open(part, encoding="utf-8")) if os.path.exists(part) else {}
    want = set(qids)
    res = {q: allres[q] for q in want if q in allres}
    qids = want - set(res)

    def one(ch):
        j = api("www.wikidata.org", {"action": "wbgetentities", "ids": "|".join(ch), "languages": "en|he",
                                     "props": "labels|descriptions|aliases|claims|sitelinks"})
        return {i: compact(e) for i, e in j["entities"].items() if "missing" not in e}
    with ThreadPoolExecutor(3) as ex:
        for i, r in enumerate(ex.map(one, chunks(sorted(qids), 50))):
            res.update(r)
            allres.update(r)
            if i % 20 == 0:
                save("entities.partial.json", allres)
                print("  entities", len(res), "/", len(want), flush=True)
    save("entities.partial.json", allres)
    return res


def resolve_titles(lang, titles):
    out = {}

    def one(ch):
        j = api(f"{lang}.wikipedia.org", {"action": "query", "prop": "pageprops", "ppprop": "wikibase_item",
                                          "redirects": "1", "titles": "|".join(ch)})["query"]
        hop = {}
        for k in ("normalized", "redirects"):
            for r in j.get(k, []):
                hop[r["from"]] = (r["to"], "tofragment" in r)
        qid = {p["title"]: p.get("pageprops", {}).get("wikibase_item") for p in j["pages"]}
        for t in ch:
            x, frag = t, False
            for _ in range(4):
                if x in hop:
                    frag |= hop[x][1]
                    x = hop[x][0]
            if qid.get(x) and not frag:  # redirect to a section is not the same person
                out[t] = qid[x]
    with ThreadPoolExecutor(3) as ex:
        list(ex.map(one, chunks(sorted(titles), 40)))
    return out


def title_of(url):
    m = re.search(r"wikipedia\.org/wiki/([^?#]+)", url or "")
    return urllib.parse.unquote(m.group(1)).replace("_", " ").strip() if m else None


def main():
    raw = json.load(open(f"{RAW}/wikidata_rabbis.json", encoding="utf-8"))
    base = {r["p"].rsplit("/", 1)[1] for r in raw}
    people = json.load(open(f"{RAW}/sefaria_people_links.json", encoding="utf-8"))
    miss = json.load(open(f"{RAW}/sefaria_missing_author_topics.json", encoding="utf-8"))
    people = {**miss, **people}

    sq = load("sefaria_qids.json")
    if sq is None:
        want = {"en": {}, "he": {}}
        for s, t in people.items():
            for l in want:
                tt = title_of((t.get("properties", {}).get(l + "WikiLink") or {}).get("value"))
                if tt:
                    want[l][s] = tt
        res = {l: resolve_titles(l, set(d.values())) for l, d in want.items()}
        sq = {}
        for s, t in people.items():
            sq[s] = {"alt": t.get("alt_ids", {}).get("wikidata"),
                     **{l: res[l].get(want[l].get(s)) for l in want}}
        save("sefaria_qids.json", sq)
    print("sefaria slugs", len(sq))

    ents = load("entities.json")
    if ents is None:
        ids = base | {q for d in sq.values() for q in d.values() if q}
        ents = entities(ids)
        ext = {q for e in ents.values() for k in ("teachers", "students") for q in e.get(k, [])} - set(ents)
        print("external teachers/students", len(ext))
        ents.update(entities(ext))
        save("entities.json", ents)
    print("entities", len(ents))

    labels = load("labels.json")
    if labels is None:  # Latin-script names for people without an English label
        langs = ["mul", "de", "fr", "nl", "es", "it", "pl", "cs", "hu", "pt", "da", "sv", "ast", "ca", "sq"]
        ids = sorted(q for q, e in ents.items() if not e.get("en"))
        labels = {}
        for ch in chunks(ids, 50):
            j = api("www.wikidata.org", {"action": "wbgetentities", "ids": "|".join(ch), "languages": "|".join(langs),
                                         "props": "labels"})
            for q, e in j["entities"].items():
                got = [e["labels"][l]["value"] for l in langs if l in e.get("labels", {})]
                latin = [g for g in got if re.search("[A-Za-z]", g)]
                if latin:
                    labels[q] = latin[0]
        save("labels.json", labels)
    print("latin labels", len(labels))

    places = load("places.json")
    if places is None:
        ids = {q for e in ents.values() for k in ("birthPlace", "deathPlace", "work", "residence", "works") for q in e.get(k, [])}
        places = entities(ids)
        ctry = {q for p in places.values() for q in p.get("country", [])} - set(places)
        places.update(entities(ctry))
        keep = ("en", "he", "coord", "country", "inst")
        places = {q: {k: v for k, v in p.items() if k in keep} for q, p in places.items()}
        save("places.json", places)
    print("places/works", len(places))

    intros = load("intros.json")
    if intros is None:
        t2q = {e["enwiki"]: q for q, e in ents.items() if e.get("enwiki")}
        intros = {}

        def one(ch):
            j = api("en.wikipedia.org", {"action": "query", "prop": "extracts", "exintro": "1", "explaintext": "1",
                                         "exlimit": "20", "titles": "|".join(ch)})
            return {t2q[p["title"]]: p["extract"][:1500] for p in j["query"]["pages"] if p.get("extract") and p["title"] in t2q}
        with ThreadPoolExecutor(3) as ex:
            for i, r in enumerate(ex.map(one, chunks(sorted(t2q), 20))):
                intros.update(r)
                if i % 25 == 0:
                    print("  intros", len(intros), "/", len(t2q), flush=True)
        save("intros.json", intros)
    print("intros", len(intros))
    part = os.path.join(CACHE, "entities.partial.json")
    if os.path.exists(part):
        os.remove(part)


if __name__ == "__main__":
    main()
