#!/usr/bin/env python3
"""Merge raw Sefaria / Wikidata / Talmudic-network data into public/data/*.json.

Inputs : $ATLAS_RAW (read-only dumps), pipeline/cache (see fetch_supplement.py), pipeline/curated.py
Outputs: scholars, edges, centers, works, commentaries (.json) in public/data, plus pipeline/build_report.json
"""
import collections, csv, difflib, itertools, json, math, os, re, sys, unicodedata
from urllib.parse import quote, unquote

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import curated as C  # noqa: E402

RAW = os.environ.get("ATLAS_RAW", "/workspace/torah-atlas/raw")
OUT = os.path.join(HERE, "..", "public", "data")
NOW = 2026
FLOOR = -80  # earliest floruit shown (the last Pairs before Hillel)
report = collections.OrderedDict()


def jl(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)


# ---------------------------------------------------------------- helpers
def norm(s):
    s = unicodedata.normalize("NFKD", s or "")
    s = "".join(c for c in s if not unicodedata.combining(c))
    return " ".join(re.sub(r"[^0-9a-z\u05d0-\u05ea]+", " ", s.lower().replace("'", "").replace("’", "").replace('"', "").replace("״", "").replace("׳", "")).split())


def slugify(s):
    s = unicodedata.normalize("NFKD", s.replace("ł", "l").replace("Ł", "L")).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s.replace("'", "")).strip("-")


def km(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (*a, *b))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))


ABBR = re.compile(r"(?:\b(?:R|b|St|Dr|Mr|Mrs|Prof|c|ca|Rav|Jr|Sr|lit|vs|etc|i\.e|e\.g|d|fl|No|vol|Heb|cf|[A-Z]))\.$")


def sentences(t):
    out, cur = [], ""
    for part in re.split(r"(?<=[.!?])\s+(?=[\"“'(A-Z\u05d0-\u05ea0-9])", t):
        cur = (cur + " " + part).strip()
        if not ABBR.search(cur):
            out.append(cur)
            cur = ""
    return out + ([cur] if cur else [])


def tidy_bio(t, wiki=False, limit=400):
    t = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", t or "")
    t = re.sub(r"<[^>]+>|\*+", "", t)
    t = re.sub(r"\s+", " ", t).strip()
    if wiki:
        for _ in range(4):  # drop (nested) parentheticals: names, pronunciations, dates
            t = re.sub(r"\s*\([^()]*\)", "", t)
        t = re.sub(r"\s+([,.;])", r"\1", re.sub(r"\[[^\]]*\]", "", t))
        t = re.sub(r",\s*,", ",", t)
    out = ""
    for s in sentences(t)[:3]:
        if out and len(out) + len(s) > limit:
            break
        out = (out + " " + s).strip()
    if len(out) > limit + 120:
        out = out[:limit].rsplit(" ", 1)[0].rstrip(",;:") + "…"
    return out


def wd_year(vals):
    """[[time, precision]...] -> (year, exact?) ; century-only dates come back inexact."""
    best = None
    for t, p in vals or []:
        m = re.match(r"([+-])(\d+)-", t)
        y = int(m.group(2)) * (-1 if m.group(1) == "-" else 1)
        if p == 7:
            y = ((abs(y) - 1) // 100 * 100 + 50) * (1 if y > 0 else -1)
        if p < 7 or y == 0:
            continue
        if best is None or min(p, 9) > min(best[1], 9):
            best = (y, p)
    return (best[0], best[1] >= 8) if best else (None, False)


# ---------------------------------------------------------------- load
people = {**jl(f"{RAW}/sefaria_missing_author_topics.json"), **jl(f"{RAW}/sefaria_people_links.json")}
index = {t: r for t, r in jl(f"{RAW}/sefaria_index_v2_all.json").items() if "title" in r}
fam = jl(f"{RAW}/net/family_tree_tables.json")
raw_qids = {r["p"].rsplit("/", 1)[1] for r in jl(f"{RAW}/wikidata_rabbis.json")}
ents, wplaces, intros, sq, latin = (jl(os.path.join(HERE, "cache", f + ".json")) for f in ("entities", "places", "intros", "sefaria_qids", "labels"))
for q, l in latin.items():
    ents[q].setdefault("en", l)

links = {}
with open(f"{RAW}/links_by_book.csv", encoding="utf-8") as f:
    for r in csv.DictReader(f):
        a, b, n = r["Text 1"], r["Text 2"], int(float(r["Link Count"]))
        if a != b:
            k = (a, b) if a < b else (b, a)
            links[k] = max(links.get(k, 0), n)

# ---------------------------------------------------------------- places
CENTER = {c["id"]: c for c in C.CENTERS}
alias2center = {}
for c in C.CENTERS:
    for part in re.split(r"[/()&]|-(?=Jaffa|Altona)", c["en"]) + [c["he"]]:
        if norm(part) not in ("", "ashkenaz"):
            alias2center[norm(part)] = c["id"]
for s, t in C.PLACE_ALIASES.items():
    if t in CENTER:
        alias2center[norm(s)] = t
for s, t in {"new york city": "new-york", "manhattan": "new-york", "vilnius": "vilna", "bratislava": "pressburg", "cairo": "fustat",
             "sepphoris": "tzippori", "hamburg": "altona", "gerona": "girona", "sanaa": "sanaa", "radun": "radin", "worms": "worms"}.items():
    alias2center[s] = t


gaz = {}
for k, g in C.PLACES.items():
    for n in {k, g[0], *re.split(r"[()]", g[0])}:
        if norm(n):
            gaz.setdefault(norm(n), g)


def P(en, he, lat, lon, basis):
    """Resolved place. Names/coords snap to a center only on a name match nearby; otherwise nearest within 12 km sets centerId."""
    cid = alias2center.get(norm(en)) or alias2center.get(norm(he))
    if cid and km((lat, lon), (CENTER[cid]["lat"], CENTER[cid]["lon"])) <= 25:
        c = CENTER[cid]
        return dict(en=c["en"], he=c["he"], lat=c["lat"], lon=c["lon"], center=cid, basis=basis)
    g = gaz.get(norm(en))
    if g and km((lat, lon), g[2:]) <= 25:
        en, he, lat, lon = g
    d, near = min((km((lat, lon), (c["lat"], c["lon"])), c["id"]) for c in C.CENTERS if c["id"] != "bnei-brak")
    return dict(en=en, he=he or en, lat=round(lat, 4), lon=round(lon, 4), center=near if d <= 12 and basis != "region" else None, basis=basis)


def center_place(cid, basis="taught"):
    c = CENTER[cid]
    return dict(en=c["en"], he=c["he"], lat=c["lat"], lon=c["lon"], center=cid, basis=basis)


REGION_NAMES = {"Catalonia", "Judea", "Galilee", "Babylonia", "Provence", "Languedoc"}
INSTITUTION = re.compile(r"universit|college|institut|seminary|yeshiva|hospital|synagogue|library|cemetery|street|straße|school|congregation|temple|beth m|academy|prison|museum|ship|airport", re.I)
CAMP = re.compile(r"concentration|extermination|auschwitz|treblinka|theresienstadt|ghetto|majdanek|sobib|be[lł][zż]ec|dachau|buchenwald|mauthausen|bergen-belsen|birkenau|displaced|trawniki|che[lł]mno|\bcamp\b|\bfort\b|ponary|paneriai|babi yar", re.I)
COUNTRY_T = {"Q6256", "Q3624078", "Q3024240", "Q7270", "Q82794", "Q28171280", "Q417175", "Q5107", "Q15634554", "Q1620908", "Q48349"}
GENERIC = {norm(x) for x in """Israel;United States;Palestine;Mandatory Palestine;Poland;Spain;Morocco;Germany;Yemen;Ashkenaz;Russian Empire;Lithuania;Egypt;Austria–Hungary;
France;Hungary;Italy;Land of Israel;Romania;North Africa;Iraq;Russia;Czechoslovakia;Ottoman Empire;Ukraine;Sasanian Empire;Castile;Soviet Union;Syria;Switzerland;
Tunisia;Belarus;Turkey;Austria;Balkans;Algeria;Argentina;Portugal;Moravia;Bohemia;Ethiopia;Kurdistan;Polish–Lithuanian Commonwealth;South Africa;Holy Roman Empire;
Afghanistan;Australia;Bukovina;Greece;Kingdom of France;Latvia;Canada;Uruguay;Brazil;Roman Empire;Iran;Belgium;Yugoslavia;Mexico;South Florida;upstate New York;
Prussia;Nazi Germany;Kingdom of the Netherlands;Principality of Catalonia;West Bank;Siberia;Galicia;Volhynia;Podolia;Transylvania;Alsace;Bavaria;England;Persia;Europe;
Asia;Netherlands;United Kingdom;Czech Republic;Slovakia;Libya;Lebanon;Mesopotamia;Lower Mesopotamia;Uzbekistan;Georgia;Serbia;Croatia;Bulgaria;Denmark;Sweden;New Jersey;
California;Middle East;Commonwealth of Nations;Schleswig-Holstein;British Empire;Rhineland;Silesia;Saxony;Slavonia;Pennsylvania;Dutch Republic;Al-Andalus;Second Polish Republic;Congress Poland;State of Palestine;Republic of Ireland;Eswatini;India;Ancient Rome""".replace("\n", "").split(";")}
REGION_MAP = {"babylon": "Babylonia", "babylonia": "Babylonia", "lower mesopotamia": "Babylonia", "mesopotamia": "Babylonia", "sasanian empire": "Babylonia",
              "judaea": "Judea", "judea": "Judea", "roman judea": "Judea", "galilee": "Galilee", "syria palaestina": "Galilee", "provence": "Provence", "languedoc": "Languedoc"}

label_votes = collections.defaultdict(collections.Counter)  # city label -> QIDs rabbis are actually linked to
for q in raw_qids:
    for f in ("work", "residence", "deathPlace", "birthPlace"):
        for z in ents.get(q, {}).get(f, []):
            if z in wplaces and wplaces[z].get("coord"):
                label_votes[norm(wplaces[z].get("en"))][z] += 1


MEDICAL = re.compile(r"medical cent|hospital|cemeter|clinic|infirmary|sanatori|hospice|בי?ת[ -]ה?חולים|מרכז רפואי|מרכז הרפואי|בי?ת[ -]ה?קברות|בי?ת[ -]ה?עלמין|מרפאה", re.I)
institutions = {"mapped": {}, "inferred": {}, "unmapped": {}}


def parent_city(z, basis):
    """The city a hospital or cemetery stands in: by table, else the most-cited city within 12 km."""
    p = wplaces[z]
    name, to = p.get("en") or p.get("he"), C.INSTITUTION_CITY.get(z)
    if to:
        r = center_place(to, basis) if to in CENTER else P(*to, basis) if isinstance(to, tuple) else wd_place(to, basis)
        if not r:
            raise SystemExit(f"institution city does not resolve: {z} {name} -> {to}")
        institutions["mapped"][name] = r["en"]
        return r
    if not p.get("coord"):
        institutions["unmapped"][name] = "no coordinates"
        return None
    near = [(n, c) for votes in label_votes.values() for c, n in votes.items()
            if not MEDICAL.search(f"{wplaces[c].get('en')} {wplaces[c].get('he')}") and km(p["coord"][0], wplaces[c]["coord"][0]) <= 12]
    for _, c in sorted(near, reverse=True):
        r = wd_place(c, basis)
        if r and r["basis"] != "region":
            institutions["inferred"][name] = r["en"]
            return r
    institutions["unmapped"][name] = "kept as recorded"
    return P(name, p.get("he"), *p["coord"][0], basis)


def wd_place(z, basis):
    p = wplaces.get(z)
    if p and MEDICAL.search(f"{p.get('en')} {p.get('he')}"):
        return parent_city(z, basis)
    if not p or not p.get("coord") or not p.get("en"):
        return None
    n = norm(p["en"])
    if n in REGION_MAP:
        e = C.PLACES[REGION_MAP[n]]
        return P(*e, "region")
    if CAMP.search(p["en"]) or INSTITUTION.search(p["en"]):
        return None
    if n in GENERIC or COUNTRY_T & set(p.get("inst", [])) or z in p.get("country", []):
        return None
    la, lo = p["coord"][0]
    if abs(la) + abs(lo) < 0.01:
        return None
    return P(p["en"], p.get("he"), la, lo, basis)


def str_place(s, basis):
    """Resolve a Sefaria place string."""
    s = (s or "").strip().strip(",").strip()
    if not s:
        return None
    for cand in (s, s.split(",")[0].strip(), s.split("/")[0].strip(), s.split(";")[0].split(",")[0].strip()):
        t = C.PLACE_ALIASES.get(cand, cand)
        if t in CENTER:
            return center_place(t, basis)
        if t in C.PLACES:
            return P(*C.PLACES[t], "region" if t in REGION_NAMES else basis)
        n = norm(t)
        if n in alias2center:
            return center_place(alias2center[n], basis)
        if n in label_votes and n not in GENERIC:
            r = wd_place(label_votes[n].most_common(1)[0][0], basis)
            if r:
                return r
    return None


def key_place(k, basis):
    p = str_place(k, basis)
    if not p:
        raise SystemExit(f"curated place does not resolve: {k}")
    return p


# ---------------------------------------------------------------- people
val = lambda t, k: (t.get("properties", {}).get(k) or {}).get("value")  # noqa: E731
TYPES = {"achron-person", "mishnaic-people", "talmudic-people", "rishon-person", "modern-person", "geon-person"}
GEN = {"Z1": -160, "Z2": -120, "Z3": -80, "Z4": -45, "Z5": -10, "T1": 25, "T2": 70, "T3": 95, "T4": 120, "T5": 155, "T6": 185, "TA": 215,
       "A1": 235, "A2": 270, "A3": 305, "A4": 340, "A5": 370, "A6": 405, "A7": 455}

works_dates, works_places = collections.defaultdict(list), collections.defaultdict(list)
for t, r in index.items():
    for a in r.get("authors", []):
        if r.get("compDate"):
            works_dates[a["slug"]].append(sum(r["compDate"]) // len(r["compDate"]))
        if r.get("compPlace"):
            works_places[a["slug"]].append(r["compPlace"])

persons, qid2key, dropped = {}, {}, collections.Counter()


def is_human(q):
    return q in ents and "Q5" in ents[q].get("inst", [])


for slug, t in people.items():
    if slug in C.EXCLUDE or slug in C.SLUG_MERGE:
        continue
    isa = {l["topic"] for l in t.get("links", {}).get("is-a", {}).get("links", [])}
    if not (isa & TYPES or t.get("subclass") == "author") or ("biblical-figures" in isa and not val(t, "generation")):
        continue
    d = sq.get(slug, {})
    q = C.QID_FIX[slug] if slug in C.QID_FIX else next((z for z in (d.get("en"), d.get("he"), d.get("alt")) if z and is_human(z)), None)
    if q in qid2key:
        q = None
    if q:
        qid2key[q] = slug
    persons[slug] = dict(key=slug, sef=t, q=q, wd=ents.get(q, {}))
for q in sorted(raw_qids, key=lambda z: int(z[1:])):
    if q in qid2key:
        continue
    if not is_human(q):
        dropped["wikidata: not a person"] += 1
        continue
    persons[q] = dict(key=q, sef=None, q=q, wd=ents[q])
    qid2key[q] = q

# Identity matching: Sefaria topics without a usable wiki link vs. Wikidata people, on shared name plus dates
TITLE_RE = re.compile(r"^(rabbi|rebbi|rabban|rav|r|rabbeinu|rabbenu|רבי|רב|רבן|הרב|רבנו|רבינו|ר) (?=.)")
heb_key = lambda s: norm(re.sub(r"[\u200e\u200f\u0591-\u05c7]|\([^)]*\)", "", s or "")).replace(" בר ", " בן ").replace(" ברבי ", " בן ").replace(" בן רבי ", " בן ")  # noqa: E731


def name_keys(p):
    t, w = p["sef"], p["wd"]
    raw_names = [w.get("en"), w.get("he")] + w.get("aen", []) + w.get("ahe", []) + ([x["text"] for x in t["titles"]] + [t.get("en"), t.get("he")] if t else [])
    return {heb_key(x) for x in raw_names if x and heb_key(x)}


def life(p):
    if p["key"] in C.T1:
        return C.T1[p["key"]]["born"], C.T1[p["key"]]["died"]
    if p["sef"]:
        return tuple(int(x) if re.fullmatch(r"-?\d+", str(x)) else None for x in (val(p["sef"], "birthYear"), val(p["sef"], "deathYear")))
    return wd_year(p["wd"].get("born"))[0], wd_year(p["wd"].get("died"))[0]


for q in C.EXCLUDE_QIDS:
    persons.pop(q, None)
for q, keep in C.WD_MERGE.items():
    persons.pop(q, None)
    qid2key[q] = qid2key[keep]
wd_only = [p for p in persons.values() if not p["sef"]]
wk = {p["q"]: name_keys(p) for p in wd_only}
by_name = collections.defaultdict(set)
for q, ks in wk.items():
    for n in ks | {TITLE_RE.sub("", n) for n in ks}:
        by_name[n].add(q)
matched, found = [], {}
for p in [p for p in persons.values() if p["sef"] and not p["q"] and p["key"] not in C.QID_FIX]:
    t, ks = p["sef"], name_keys(p)
    gen = C.GEN_FIX.get(p["key"]) or val(t, "generation")
    b, d = life(p)
    hits = set()
    if gen:  # sages: exact titled name; an undated or ancient Wikidata person
        for n in ks:
            hits |= {q for q in by_name.get(n, ()) if " " in n and (life(persons[q])[0] or life(persons[q])[1] or 0) <= 520}
    elif b or d:
        for n in ks | {TITLE_RE.sub("", n) for n in ks}:
            for q in by_name.get(n, ()):
                wb, wd_d = life(persons[q])
                if (d and wd_d and abs(d - wd_d) <= 3) or (b and wb and abs(b - wb) <= 3 and not (d and wd_d and abs(d - wd_d) > 12)):
                    hits.add(q)
        if not hits and b and d:  # same exact life dates and a shared distinctive name word
            words = {x for n in ks for x in n.split() if len(x) >= 5}
            for q, qk in wk.items():
                if life(persons.get(q, p)) == (b, d) and q in persons and words & {x for n in qk for x in n.split()}:
                    hits.add(q)
    if hits:
        found[p["key"]] = hits
claims = collections.Counter(q for hs in found.values() for q in hs)
for k, hits in found.items():
    p = persons[k]
    matched.append((k, [(q, ents[q].get("en"), claims[q]) for q in sorted(hits)]))
    own = [q for q in hits if claims[q] == 1]  # an article claimed by two sages of one name belongs to neither
    if own:
        p["q"] = max(own, key=lambda q: (ents[q].get("nlinks", 0), q))
        p["wd"] = ents[p["q"]]
    for q in hits:
        if claims[q] == 1:
            qid2key[q] = k
        else:
            qid2key.pop(q, None)
        persons.pop(q, None)
report["identity_matches"] = len(matched)

title2q = {e["enwiki"]: q for q, e in ents.items() if e.get("enwiki")}


def resolve(k):
    if k.startswith("w:"):
        q = title2q.get(k[2:])
        if q is None:
            raise SystemExit(f"curated person does not resolve: {k}")
        k = q
    if re.fullmatch(r"Q\d+", k):
        if k not in qid2key:
            persons[k] = dict(key=k, sef=None, q=k, wd=ents[k])
            qid2key[k] = k
        return qid2key[k]
    k = C.SLUG_MERGE.get(k, k)
    if k not in persons:
        raise SystemExit(f"curated person does not resolve: {k}")
    return k


T1 = {resolve(k): v for k, v in C.T1.items()}
PLACE_FIX = {resolve(k): v for k, v in C.PLACE_FIX.items()}
FIX = {resolve(k): v for k, v in C.PERSON_FIX.items()}
CUR_EDGES = []
for line in C.MESORAH.strip().splitlines():
    t, ss = line.split(" > ")
    CUR_EDGES += [(resolve(t.strip()), resolve(s.strip())) for s in ss.split(",")]
curated_people = {k for e in CUR_EDGES for k in e} | set(T1)


def dates(p):
    """-> born, died, flourished, generation"""
    k, t, w = p["key"], p["sef"], p["wd"]
    gen = C.GEN_FIX.get(k) or (val(t, "generation") if t else None)
    gfl = round(sum(GEN[g] for g in gen.split("/")) / len(gen.split("/"))) if gen and all(g in GEN for g in gen.split("/")) else None
    if k in T1:
        b, d = T1[k]["born"], T1[k]["died"]
        return b, d, gfl if gfl is not None else min(b + 45, d), gen
    if k in FIX:
        b, d = FIX[k].get("born"), FIX[k].get("died")
        return b, d, FIX[k].get("fl") or (min(b + 45, d) if b and d else d - 15 if d else b + 45), None
    (wb, wbx), (wd_, wdx) = wd_year(w.get("born")), wd_year(w.get("died"))
    sb, sd = (val(t, "birthYear"), val(t, "deathYear")) if t else (None, None)
    sb, sd = (x if isinstance(x, int) else (int(x) if isinstance(x, str) and re.fullmatch(r"-?\d+", x) else None) for x in (sb, sd))
    wd_exact = any(pr >= 10 for _, pr in w.get("died", []))
    b = sb if sb is not None else (wb if wbx else None)
    d = wd_ if wd_exact else sd if sd is not None else (wd_ if wdx else None)
    if gfl is not None:  # Talmudic sage: keep individual years only if they fit the generation
        ok = b is not None and d is not None and 15 < d - b < 110 and b - 15 <= gfl <= d + 25
        return (b if ok else None), (d if ok else None), gfl, gen
    if b is not None and d is not None and not 15 <= d - b <= 115:
        if wb and wd_ and 15 <= wd_ - wb <= 115:
            b, d = wb, wd_
        else:
            b = None
    if b is not None and b > NOW - 18:
        b = None
    if b is not None and d is not None:
        fl = min(b + 45, d)
    elif d is not None:
        fl = d - 15
    elif b is not None:
        fl = min(b + 45, NOW)
    else:
        fl = wd_year(w.get("fl"))[0]
        if fl is None and works_dates.get(k):
            fl = sorted(works_dates[k])[len(works_dates[k]) // 2]
        if fl is None:  # century-level dates only
            fl = wb or wd_
    return b, d, fl, None


def place(p, gen, fl):
    k, t, w = p["key"], p["sef"], p["wd"]
    if k in T1:
        return key_place(T1[k]["place"], "taught")
    if k in PLACE_FIX:
        return key_place(PLACE_FIX[k], "taught")
    if FIX.get(k, {}).get("place"):
        return key_place(FIX[k]["place"], "taught")
    if k in C.SAGE_PLACE:
        return key_place(C.SAGE_PLACE[k], "taught")
    if gen:
        reg = "Babylonia" if k in C.BABYLONIAN or (gen[0] == "A" and re.match(r"(the-babylonian|rav-|rava|ravina|rafram|rabbah|mar-)", k)) else \
            ("Judea" if gen[0] == "Z" or gen in ("T1", "T2", "T3", "T4") else "Galilee")
        return P(*C.PLACES[reg], "region")
    cands = [(z, "worked") for z in w.get("work", [])] + [(z, "lived") for z in w.get("residence", [])]
    regional = None
    for z, basis in cands:
        r = wd_place(z, basis)
        if r and r["basis"] != "region":
            return r
        regional = regional or r
    trail = []
    if t:
        trail.append(str_place(val(t, "deathPlace"), "died"))
    trail += [wd_place(z, "died") for z in w.get("deathPlace", [])]
    if t:
        trail.append(str_place(val(t, "birthPlace"), "born"))
    trail += [wd_place(z, "born") for z in w.get("birthPlace", [])]
    trail += [str_place(s, "worked") for s in works_places.get(k, [])[:5]]
    for r in trail:
        if r and r["basis"] != "region":
            return r
        regional = regional or r
    return regional


def era_of(b, d, fl, gen, sef, pl):
    if gen:
        return "Amoraim" if gen[0] == "A" else "Tannaim"
    if fl <= 217:
        return "Tannaim"
    if fl <= 500:
        return "Amoraim"
    if fl <= 1040:
        east = pl["lon"] > 34 and pl["lat"] < 38
        if fl <= 950 or (east and (b or fl - 45) < 1000):
            return "Geonim"
        return "Rishonim"
    if 1440 <= fl <= 1560 and sef and val(sef, "era") in ("RI", "AH"):
        return "Rishonim" if val(sef, "era") == "RI" else "Acharonim"
    if fl < 1500:
        return "Rishonim"
    if (d is not None and d >= 1945) or (d is None and (b or fl - 45) >= 1875):
        return "Modern"
    return "Acharonim"


HEB = re.compile("[\u05d0-\u05ea]")


def tidy_he(s):
    """A Hebrew name for display: no vowel points, disambiguation numbers, life dates or 'Surname, Given' library order."""
    s = re.sub(r"[\u0591-\u05bd\u05bf-\u05c7\u200e\u200f]", "", s or "")
    s = re.sub(r"\s*\([^()]*\d[^()]*\)", "", s).strip()
    s = C.HE_NAME_FIX.get(s, s)
    parts = [x.strip() for x in s.split(",") if x.strip() and not re.search(r"\d", x)]
    if len(parts) > 1:
        epithet = re.fullmatch(r"[המ]\S+", parts[1])  # "Daniel, the Babylonian" is already in order
        if " " not in parts[0] and not epithet:
            parts = [" ".join(parts[1:] + parts[:1])]
        elif epithet:
            parts = [" ".join(parts)]
    return ", ".join(parts)


def hebrew_name(r):
    """The recorded name, else (in order) curated, Hebrew Wikipedia title, first Hebrew alias."""
    w, t = r["p"]["wd"], r["p"]["sef"]
    pool = [r["he"], C.HE_NAMES.get(r["key"]), re.sub(r"\s*\([^()]*\)", "", w.get("hewiki") or "")]
    pool += [x["text"] for x in (t or {}).get("titles", []) if x.get("lang") == "he"] + w.get("ahe", [])
    return next((h for h in map(tidy_he, pool) if HEB.search(h)), "")


clean_he = lambda s: re.sub(r"[\u200e\u200f]", "", s or "").strip()  # noqa: E731


def names(p):
    t, w, k = p["sef"], p["wd"], p["key"]
    pool = []
    if t:
        en, he = t.get("en") or w.get("en"), t.get("he") or w.get("he")
        pool += [x["text"] for x in t.get("titles", [])]
        pool += [w.get("en"), w.get("he")]
    else:
        en, he = w.get("en"), w.get("he")
        if not en:
            en = next((a for a in w.get("aen", []) if not HEB.search(a)), None)
    en = re.sub(r"\s+", " ", re.sub(r"[\[\]]", "", en or "")).replace("R, ", "R. ").strip()
    if k in T1:
        pool = C.EXTRA_ALIASES.get(k, []) + [en, he] + pool
        en, he = T1[k]["en"], T1[k]["he"]
    pool += w.get("aen", []) + w.get("ahe", [])
    he = clean_he(he) if HEB.search(he or "") else ""
    seen, out = {norm(en), norm(he)}, {"en": [], "he": []}
    for a in pool:
        a = clean_he(a)
        a = re.sub(r"[\u0591-\u05c7]", "", a)
        if not a or len(a) > 45 or norm(a) in seen or not norm(a):
            continue
        seen.add(norm(a))
        out["he" if HEB.search(a) else "en"].append(a)
    ne = min(len(out["en"]), max(4, 6 - len(out["he"])))
    return en, he, (out["en"][:ne] + out["he"][:6 - ne])[:6]


recs = {}
for k, p in persons.items():
    src = "sefaria" if p["sef"] else "wikidata"
    b, d, fl, gen = dates(p)
    if fl is None:
        dropped[f"{src}: no usable date"] += 1
        continue
    if fl < FLOOR:
        dropped[f"{src}: before {FLOOR}"] += 1
        continue
    pl = place(p, gen, fl)
    if not pl:
        dropped[f"{src}: no place more specific than a country"] += 1
        continue
    en, he, al = names(p)
    if not en:
        dropped[f"{src}: no Latin-script name"] += 1
        continue
    recs[k] = dict(key=k, en=en, he=he, aliases=al, born=b, died=d, fl=min(fl, NOW), gen=gen, pl=pl, era=era_of(b, d, fl, gen, p["sef"], pl), p=p)

# merge Wikidata duplicates: same normalised name and same life dates (within a year)
ALIAS_KEY = {}
by = collections.defaultdict(list)
for k, r in recs.items():
    for n in {("en", norm(r["en"])), ("he", norm(re.sub(r"\([^)]*\)", "", r["he"])))}:
        if n[1]:
            by[n].append(k)
for ks in by.values():
    ks = sorted(ks, key=lambda k: (k not in curated_people, recs[k]["p"]["sef"] is None, -recs[k]["p"]["wd"].get("nlinks", 0)))
    for i, a in enumerate(ks):
        for z in ks[i + 1:]:
            A, Z = recs[a], recs[z]
            if a in ALIAS_KEY or z in ALIAS_KEY or Z["p"]["sef"]:
                continue
            if A["died"] and Z["died"] and abs(A["died"] - Z["died"]) <= 1 and (not A["born"] or not Z["born"] or abs(A["born"] - Z["born"]) <= 3):
                ALIAS_KEY[z] = a
sorted_name = lambda r: " ".join(sorted(norm(r["en"]).split()))  # noqa: E731
same_life = collections.defaultdict(list)
for k, r in recs.items():
    if r["born"] and r["died"] and k not in ALIAS_KEY and not r["gen"]:
        same_life[(r["born"], r["died"])].append(k)
for ks in same_life.values():  # identical life dates and a near-identical name
    ks.sort(key=lambda k: (k not in curated_people, recs[k]["p"]["sef"] is None, -recs[k]["p"]["wd"].get("nlinks", 0), k))
    for a, z in itertools.combinations(ks, 2):
        if a not in ALIAS_KEY and z not in ALIAS_KEY and not recs[z]["p"]["sef"] and \
                difflib.SequenceMatcher(None, sorted_name(recs[a]), sorted_name(recs[z])).ratio() >= 0.8:
            ALIAS_KEY[z] = a
report["merged_pairs"] = [f"{recs[z]['en']} -> {recs[a]['en']}" for z, a in ALIAS_KEY.items()]
for z, a in ALIAS_KEY.items():
    if a in recs and not recs[a]["p"]["q"]:  # inherit wiki links and works from the merged item
        recs[a]["p"].update(q=recs[z]["p"]["q"], wd=recs[z]["p"]["wd"])
for z in ALIAS_KEY:
    recs.pop(z)
report["merged_duplicates"] = len(ALIAS_KEY)
filled = 0
for r in recs.values():  # after merging, so that display names cannot change who is merged with whom
    he = hebrew_name(r)
    filled += bool(he and not r["he"])
    r["he"] = he
    r["aliases"] = [a for a in r["aliases"] if norm(a) != norm(he)]
report["hebrew_names_filled"] = filled


def canon(k):
    while k in ALIAS_KEY:
        k = ALIAS_KEY[k]
    return k if k in recs else None


missing = [k for k in curated_people if not canon(k)]
if missing:
    raise SystemExit(f"curated people without date/place: {missing}")

used = set()
for k, r in recs.items():
    i = T1[k]["id"] if k in T1 else (k if re.fullmatch(r"Q\d+", k) else re.sub(r"\d+$", "", slugify(k)).strip("-"))
    if i in used:
        i = slugify(k)
    assert i not in used, i
    used.add(i)
    r["id"] = i

# ---------------------------------------------------------------- edges
cand = collections.OrderedDict()


def add_edge(t, s, src):
    t, s = canon(t), canon(s)
    if t and s and t != s:
        cand.setdefault((t, s), set()).add(src)


for t, s in CUR_EDGES:
    add_edge(t, s, "curated")
slugkey = lambda s: C.SLUG_MERGE.get(s, s)  # noqa: E731
rej = {(resolve(a), resolve(b)) for a, b in C.REJECT_EDGES}
for slug, t in people.items():
    for l in t.get("links", {}).get("learned-from", {}).get("links", []):
        add_edge(slugkey(l["topic"]), slugkey(slug), "sefaria")
    for l in t.get("links", {}).get("taught", {}).get("links", []):
        add_edge(slugkey(slug), slugkey(l["topic"]), "sefaria")
for q, e in ents.items():
    for t in e.get("teachers", []):
        add_edge(qid2key.get(t, t), qid2key.get(q, q), "wikidata")
    for s in e.get("students", []):
        add_edge(qid2key.get(q, q), qid2key.get(s, s), "wikidata")
# Talmudic family tree: match sages by title + Hebrew name, unambiguous matches in the same era only
hn = collections.defaultdict(set)
for k, r in recs.items():
    if r["gen"]:
        for x in [r["he"]] + [t["text"] for t in r["p"]["sef"]["titles"] if t["lang"] == "he"]:
            hn[heb_key(x)].add(k)
fsage, fcount = {}, collections.Counter()
full = {r[0]: heb_key(f"{r[2]} {r[1]}") for r in fam["sages"]["rows"]}
fcount.update(full.values())
for sid, n in full.items():
    if len(hn.get(n, ())) == 1 and fcount[n] == 1:
        fsage[sid] = next(iter(hn[n]))
for st, te in fam["lineage"]["rows"]:
    if st in fsage and te in fsage:
        add_edge(fsage[te], fsage[st], "familytree")

edge_drop = collections.Counter()
good = {}


def birth(r):
    return r["born"] if r["born"] is not None else r["fl"] - 45


for (t, s), src in cand.items():
    if "curated" in src:
        good[(t, s)] = src
        continue
    T, S = recs[t], recs[s]
    if (t, s) in rej:
        edge_drop["known error"] += 1
    elif (s, t) in cand and ("curated" in cand[(s, t)] or (birth(S), s) < (birth(T), t)):
        edge_drop["reversed duplicate"] += 1
    elif T["gen"] and S["gen"] and not -20 <= S["fl"] - T["fl"] <= 85:
        edge_drop["generations too far apart"] += 1
    elif not (T["gen"] and S["gen"]) and (birth(T) > birth(S) + 12 or (T["died"] if T["died"] is not None else birth(T) + 85) < birth(S) + 8):
        edge_drop["lifetimes do not fit"] += 1
    else:
        good[(t, s)] = src
deg = collections.Counter(k for e in good for k in e)
report["edges_by_source"] = dict(collections.Counter(x for v in good.values() for x in v))
report["edges_dropped"] = dict(edge_drop)

# ---------------------------------------------------------------- works & commentaries
TORAH = {"Genesis", "Exodus", "Leviticus", "Numbers", "Deuteronomy"}


def corpus(b):
    c = index.get(b, {}).get("categories", [""])
    if b in TORAH or b == "Torah":
        return "Torah"
    if b.startswith("Mishneh Torah"):
        return "Mishneh Torah"
    if b.startswith("Shulchan Arukh, "):
        return "Shulchan Aruch"
    if b == "Zohar":
        return "Zohar"
    if index.get(b, {}).get("dependence"):
        return None
    if c[0] == "Mishnah" or b.startswith("Mishnah "):
        return "Mishnah"
    if c[:2] == ["Talmud", "Bavli"]:
        return "Talmud Bavli"
    if c[:2] == ["Talmud", "Yerushalmi"]:
        return "Talmud Yerushalmi"
    if c[0] == "Tanakh":
        return "Nevi'im & Ketuvim"
    if c[0] == "Tosefta":
        return "Tosefta"
    return None


CORPUS_HE = {"Torah": "תורה", "Mishnah": "משנה", "Talmud Bavli": "תלמוד בבלי", "Mishneh Torah": "משנה תורה", "Shulchan Aruch": "שולחן ערוך",
             "Zohar": "זוהר", "Talmud Yerushalmi": "תלמוד ירושלמי", "Nevi'im & Ketuvim": "נביאים וכתובים", "Tosefta": "תוספתא"}
CAT_PLACE = {"Tanakh": "jerusalem", "Mishnah": "tzippori", "Tosefta": "tzippori", "Second Temple": "jerusalem"}
sef_url = lambda t: "https://www.sefaria.org/" + quote(t.replace(" ", "_"), safe="_,;'()")  # noqa: E731


def bases(r):
    if not r.get("dependence"):
        return []
    return [b["en"] if isinstance(b, dict) else b for b in r.get("base_text_titles") or []]


def ctitle(r, lang="en"):
    ct = r.get("collective_title")
    if isinstance(ct, dict) and ct.get(lang):
        return ct[lang]
    if isinstance(ct, str) and lang == "en":
        return ct
    return None


def wfix(r):
    return C.WORK_FIX.get(r["title"]) or C.WORK_FIX.get(ctitle(r))


def rec_year(r):
    a = author(r)
    if wfix(r) and wfix(r)[1]:
        return wfix(r)[1]
    if r.get("compDate"):
        y = round(sum(r["compDate"]) / len(r["compDate"]))
        # a composition date outside the author's lifetime is a metadata error; fall back to the floruit
        if not (a and ((a["born"] is not None and y < a["born"] + 12) or (a["died"] is not None and y > a["died"] + 5))):
            return y
    if a:
        return a["fl"]
    return r["pubDate"][0] if r.get("pubDate") else None


def author(r):
    for a in r.get("authors", []):
        k = canon(slugkey(a["slug"]))
        if k:
            return recs[k]
    return None


VAGUE = re.compile(r"Middle-Age|^Poland$|^Italy$|^Israel$|^State of Israel$|^Lithuania$|^Nikopol$|^Spain")


def rec_place(r):
    a, s = author(r), r.get("compPlace") or ""
    if wfix(r):
        return key_place(wfix(r)[0], "composed")
    pl = None if VAGUE.search(s) and a else str_place(s, "composed")
    if pl and pl["basis"] == "region" and a:
        pl = None
    if pl or a:
        return pl or a["pl"]
    cat = r["categories"]
    if cat[:2] == ["Talmud", "Bavli"] and not r.get("dependence"):
        return center_place("sura")
    if cat[:2] == ["Talmud", "Yerushalmi"] and not r.get("dependence"):
        return center_place("tiberias")
    if cat[0] in CAT_PLACE and not r.get("dependence"):
        return center_place(CAT_PLACE[cat[0]])
    return None


# volumes without an author inherit the single author of the same collective title
coll_auth = collections.defaultdict(dict)
for r in index.values():
    if bases(r) and ctitle(r) and r.get("authors"):
        coll_auth[ctitle(r)][r["authors"][0]["slug"]] = r["authors"]
for r in index.values():
    ca = coll_auth.get(ctitle(r), {})
    if bases(r) and not r.get("authors") and len(ca) == 1 and ctitle(r) not in C.MERGE_SETS | {"Haggahot", "Comment"}:
        r["authors"] = next(iter(ca.values()))

groups, work_id = collections.OrderedDict(), {}
for t, r in index.items():
    bs = bases(r)
    cl = corpus(bs[0]) if bs else None
    ct = ctitle(r) or t.split(" on ")[0]
    if cl:
        key = ("C", ct, (r.get("authors") or [{}])[0].get("slug"), cl)
    elif t.startswith("Mishneh Torah, "):
        key = ("F", "Mishneh Torah")
    elif t == "Zohar":
        key = ("F", "Zohar")
    else:
        key = ("B", t)
    groups.setdefault(key, []).append(t)
for coll in C.MERGE_SETS:
    ks = sorted((k for k in groups if k[0] == "C" and k[1] == coll and k[3] == "Mishnah"), key=lambda k: -len(groups[k]))
    for k in ks[1:]:
        groups[ks[0]] += groups.pop(k)
for key in [k for k in groups if k[0] == "C" and k[2] is None]:  # attach unattributed volumes to the attributed set
    same = [k for k in groups if k[0] == "C" and k[2] and k[1] == key[1] and k[3] == key[3]]
    if len(same) == 1:
        groups[same[0]] += groups.pop(key)

FEAT = {}
for line in C.FEATURED_COMMENTARIES.splitlines():
    base, coll, ti, he, ak, aen, ahe, y, plc, su, rel = line.split("|")
    FEAT[(base, coll)] = dict(title=ti, he=he, ak=resolve(ak) if ak else None, aen=aen, ahe=ahe, year=int(y), place=key_place(plc, "composed"), url=su, rel=rel)

works, workrec = collections.OrderedDict(), {}
wids = set()


def new_id(s):
    s = slugify(s) or "work"
    i, n = s, 2
    while i in wids:
        i, n = f"{s}-{n}", n + 1
    wids.add(i)
    return i


def authorship(a, f=None, r=None):
    if f and f["ak"]:
        a = recs.get(canon(f["ak"]))
    if f and not f["ak"]:
        return None, f["aen"], f["ahe"]
    if a:
        return a["id"], a["en"], a["he"]
    au = (r or {}).get("authors") or [{}]
    return None, au[0].get("en") or "", tidy_he(au[0].get("he") or C.HE_NAMES.get(au[0].get("slug"), ""))


def put_work(i, title, he, cat, auth, year, pl, url, featured=False):
    works[i] = dict(id=i, title=title, heTitle=he, category=cat, authorId=auth[0], authorEn=auth[1], authorHe=auth[2], year=year, cityEn=pl["en"], cityHe=pl["he"],
                    lat=pl["lat"], lon=pl["lon"], sefariaUrl=url, featured=featured, commentaryCount=0)
    workrec[i] = dict(links=0, titles=[], rel=None)


for name, f in C.FEATURED.items():
    a = recs[canon(resolve(f["author"]))] if f.get("author") else None
    wids.add(f["id"])
    aen = (a["id"], a["en"], a["he"]) if a else (None, "Traditionally: Moses" if name == "Torah" else "Traditionally: Rabbi Shimon bar Yochai", "משה רבנו" if name == "Torah" else "רבי שמעון בר יוחאי")
    put_work(f["id"], name, f["he"], f["cat"], aen, f["year"], key_place(f["place"], "composed"), f["url"], True)

work_drop = collections.Counter()
feat_used = set()
for key, ts in groups.items():
    r = index[ts[0]]
    if key[0] == "F":
        i = C.FEATURED[key[1]]["id"]
    else:
        a = author(r)
        f = FEAT.get((key[3], key[1])) if key[0] == "C" else None
        # one collective title can be used by several authors; the curated row describes only its own
        if f and not f["ak"]:
            a = None
        if f and f["ak"] and a and canon(f["ak"]) != a["key"]:
            f = None
        if f:
            feat_used.add((key[3], key[1]))
        ys = [y for y in map(rec_year, (index[t] for t in ts)) if y is not None]
        y = f["year"] if f else (sorted(ys)[len(ys) // 2] if ys else None)
        pl = f["place"] if f else rec_place(r)
        if not pl:
            work_drop["no resolvable place"] += len(ts)
            continue
        if y is None:
            work_drop["no resolvable year"] += len(ts)
            continue
        if key[0] == "C":
            title, he = f"{key[1]} on {key[3]}", f"{ctitle(r, 'he') or key[1]} על {CORPUS_HE[key[3]]}"
            if len(ts) == 1:
                title, he = r["title"], r.get("heTitle") or he
            if f:
                title, he = f["title"], f["he"]
        else:
            title, he = r["title"], r.get("heTitle") or ""
        i = new_id(title)
        url = sef_url(f["url"]) if f and f["url"] in index else sef_url(ts[0])
        put_work(i, title, he, r["categories"][0], authorship(a, f, r), y, pl, url)
        workrec[i]["rel"] = f["rel"] if f else None
    workrec[i]["titles"] += ts
    for t in ts:
        work_id[t] = i
for (base, coll), f in FEAT.items():
    if (base, coll) not in feat_used:
        i = new_id(f["title"])
        hit = f["url"] if f["url"] in index else (coll if coll in index else None)
        if hit and hit in work_id:  # already a stand-alone Sefaria work: reuse it, with the curated metadata
            i = work_id[hit]
            keep = workrec[i]
        else:
            keep = None
        put_work(i, f["title"], f["he"], C.FEATURED[base]["cat"], authorship(None, f), f["year"], f["place"], sef_url(hit) if hit else None)
        if keep:
            workrec[i]["titles"] = keep["titles"]
        workrec[i]["rel"] = f["rel"]
        workrec[i]["feat"] = base

nbr = collections.defaultdict(dict)
for (a, b), n in links.items():
    if a in work_id and b in work_id:
        nbr[a][b] = n
        nbr[b][a] = n


def entry(i, title, he, year, pl, url, n, rel, a):
    au = recs_by_id.get(a) if a else None
    w = works[i]
    return dict(workId=i, title=title, heTitle=he, authorId=a, authorEn=w["authorEn"], authorHe=w["authorHe"], year=year,
                era=au["era"] if au else era_of(None, None, year, None, None, pl), cityEn=pl["en"], cityHe=pl["he"], lat=pl["lat"], lon=pl["lon"],
                sefariaUrl=url, linkCount=n, relationship=rel)


recs_by_id = {r["id"]: r for r in recs.values()}
w_pl = lambda i: dict(en=works[i]["cityEn"], he=works[i]["cityHe"], lat=works[i]["lat"], lon=works[i]["lon"])  # noqa: E731
DEP_REL = {"targum": "targum", "midrash": "midrash", "guides": "guide"}
comm = collections.defaultdict(list)
agg = collections.defaultdict(lambda: collections.defaultdict(int))
for t, r in index.items():
    i = work_id.get(t)
    if not i or not bases(r):
        continue
    for b in dict.fromkeys(bases(r)):
        cl, n = corpus(b), nbr[t].get(b, 0)
        if cl in C.FEATURED:
            agg[C.FEATURED[cl]["id"]][i] += n
        bi = work_id.get(b)
        if not bi or bi == i or bi in ("mishneh-torah", "zohar"):
            continue
        rel = workrec[i]["rel"] or DEP_REL.get(r["dependence"].lower()) or ("super-commentary" if index[b].get("dependence") else "commentary")
        w = works[i]
        old = next((e for e in comm[bi] if e["workId"] == i), None)
        if old:  # base is itself a multi-volume set: one row per commentary, not one per tractate
            old.update(title=w["title"], heTitle=w["heTitle"], sefariaUrl=w["sefariaUrl"], linkCount=old["linkCount"] + n)
            continue
        comm[bi].append(entry(i, r["title"], r.get("heTitle") or "", works[i]["year"], w_pl(i), sef_url(t), n, rel, works[i]["authorId"]))
FT = {f["id"]: n for n, f in C.FEATURED.items()}
base_members = {f["id"]: [t for t in index if corpus(t) == n and not index[t].get("dependence")] for n, f in C.FEATURED.items()}
for i, w in workrec.items():
    if w.get("feat"):
        bid = C.FEATURED[w["feat"]]["id"]
        agg[bid][i] += sum(nbr[t].get(b, 0) for t in w["titles"] for b in base_members[bid])
for bid, d in agg.items():
    for i, n in d.items():
        w = works[i]
        dep = (index[workrec[i]["titles"][0]].get("dependence") or "").lower() if workrec[i]["titles"] else ""
        comm[bid].append(entry(i, w["title"], w["heTitle"], w["year"], w_pl(i), w["sefariaUrl"], n, workrec[i]["rel"] or DEP_REL.get(dep, "commentary"), w["authorId"]))

# base works without dedicated commentaries: later works that Sefaria's link graph ties to them most strongly
SKIP_CAT = {"Reference"}
for t, r in index.items():
    i = work_id.get(t)
    if not i or r.get("dependence") or i in FT or r["categories"][0] in SKIP_CAT or len(comm.get(i, [])) >= 3:
        continue
    have = {e["workId"] for e in comm.get(i, [])}
    tot = collections.Counter()
    for o, n in nbr[t].items():
        oi = work_id[o]
        if oi != i and oi not in have and oi not in FT and index[o]["categories"][0] not in SKIP_CAT and works[oi]["year"] > works[i]["year"]:
            tot[oi] += n
    for oi, n in tot.most_common(12):
        if n >= 5:
            w = works[oi]
            comm[i].append(entry(oi, w["title"], w["heTitle"], w["year"], w_pl(oi), w["sefariaUrl"], n, "linked", w["authorId"]))
comm = {i: sorted(v, key=lambda e: (e["year"], e["title"])) for i, v in comm.items() if v}
for i, v in comm.items():
    works[i]["commentaryCount"] = len(v)
for (a, b), n in links.items():
    for t in (a, b):
        if t in work_id:
            workrec[work_id[t]]["links"] += n
report["works_dropped"] = dict(work_drop)

by_author = collections.defaultdict(list)
for i, w in works.items():
    if w["authorId"]:
        by_author[w["authorId"]].append((-workrec[i]["links"], w["title"]))

# ---------------------------------------------------------------- scholars: tiers, bios, output
CANON_BIO = C.BIOS


def score(r):
    w, t = r["p"]["wd"], r["p"]["sef"]
    n = len(by_author.get(r["id"], []))
    lk = -sum(x[0] for x in by_author.get(r["id"], []))
    s = 1.3 * math.log2(1 + w.get("nlinks", 0)) + 0.6 * math.log2(1 + deg[r["key"]]) + 1.1 * math.log2(1 + n) + 0.35 * math.log2(1 + lk)
    if t:
        s += 1.5 + 0.55 * math.log2(1 + (t.get("numSources") or 0))
    if r["key"] in curated_people:
        s += 2.5
    if r["era"] == "Modern" and not t:
        s -= 2
    return s


for r in recs.values():
    r["score"] = score(r)
rank = sorted((r for r in recs.values() if r["key"] not in T1), key=lambda r: (-r["score"], r["id"]))
for n, r in enumerate(rank):
    r["tier"] = 2 if n < 340 else 3 if n < 340 + 1250 else 4
for k in T1:
    recs[canon(k)]["tier"] = 1


def bio(r):
    t, w = r["p"]["sef"], r["p"]["wd"]
    if r["id"] in CANON_BIO:
        return CANON_BIO[r["id"]][0]
    if t:
        b = tidy_bio((t.get("description") or {}).get("en") or val(t, "enBio"))
        if len(b) > 40:
            return b
    b = tidy_bio(intros.get(r["p"]["q"], ""), wiki=True)
    if len(b) > 40 and "may refer to" not in b:
        return b
    cent = (r["fl"] - 1) // 100 + 1
    cent = f"{cent}{'st' if cent == 21 else 'th'}"
    ERA_D = {"Tannaim": "Sage of the Mishnaic period", "Amoraim": "Sage of the Talmudic period", "Geonim": "Scholar of the Geonic period"}
    ERA_D = collections.defaultdict(lambda: f"Rabbi of the {cent} century", ERA_D)
    d = (w.get("den") or "").strip().rstrip(".")
    if d.startswith("Holocaust victim"):
        d = "Rabbi murdered in the Holocaust"
    d = d[0].upper() + d[1:] if len(d) > 5 else ERA_D[r["era"]]
    if r["gen"]:
        reg = {"region": f"associated with {r['pl']['en']}"}.get(r["pl"]["basis"], f"who taught in {r['pl']['en']}")
        return f"{ERA_D[r['era']]} (generation {r['gen'].replace('/', '-')}), {reg}."

    def spot(f):
        z = next((wplaces[x]["en"] for x in w.get(f, []) if wplaces.get(x, {}).get("en")), None)
        return f" in {z}" if z else ""
    parts = []
    if spot("birthPlace") or r["born"]:
        parts.append("Born" + spot("birthPlace") + ((f" ({r['born']})" if spot("birthPlace") else f" {r['born']}") if r["born"] else ""))
    if spot("deathPlace") or r["died"]:
        parts.append(("died" if parts else "Died") + spot("deathPlace") + ((f" ({r['died']})" if spot("deathPlace") else f" {r['died']}") if r["died"] else ""))
    s = f"{d}." + (f" {'; '.join(parts)}." if parts else "")
    wk = [wplaces[x]["en"] for x in w.get("work", []) if wplaces.get(x, {}).get("en")][:3]
    return s + (f" Active in {', '.join(wk)}." if wk else "")


def works_of(r):
    if r["id"] in CANON_BIO:
        return CANON_BIO[r["id"]][1][:8]
    out, seen = [], set()
    for t in [x[1] for x in sorted(by_author.get(r["id"], []))] + [wplaces[z]["en"] for z in r["p"]["wd"].get("works", []) if wplaces.get(z, {}).get("en")]:
        if norm(t) not in seen:
            seen.add(norm(t))
            out.append(t)
    return out[:8]


def wiki(lang, r):
    ti = r["p"]["wd"].get(lang + "wiki")
    if ti:
        return f"https://{lang}.wikipedia.org/wiki/" + quote(ti.replace(" ", "_"), safe="_,()'")
    u = val(r["p"]["sef"], lang + "WikiLink") if r["p"]["sef"] else None
    if u and f"{lang}.wikipedia.org/wiki/" in u and r["key"] not in C.QID_FIX:
        return f"https://{lang}.wikipedia.org/wiki/" + quote(unquote(u.split("/wiki/", 1)[1]), safe="_,()'")
    return None


ERAS = ["Tannaim", "Amoraim", "Geonim", "Rishonim", "Acharonim", "Modern"]
scholars = []
for r in sorted(recs.values(), key=lambda r: (r["tier"], -r["score"], r["id"])):
    pl = r["pl"]
    scholars.append(dict(id=r["id"], en=r["en"], he=r["he"], aliases=r["aliases"], era=r["era"], born=r["born"], died=r["died"], flourished=r["fl"],
                         lat=pl["lat"], lon=pl["lon"], cityEn=pl["en"], cityHe=pl["he"], placeBasis=pl["basis"], centerId=pl["center"], tier=r["tier"], bio=bio(r),
                         works=works_of(r), sefariaUrl=f"https://www.sefaria.org/topics/{quote(r['key'], safe='()-')}" if r["p"]["sef"] else None,
                         wikiUrl=wiki("en", r), heWikiUrl=wiki("he", r)))
edges = sorted(({"from": recs[t]["id"], "to": recs[s]["id"], "type": "mesorah"} for t, s in good), key=lambda e: (e["from"], e["to"]))

centers = []
for c in C.CENTERS:
    mine = [s for s in scholars if s["centerId"] == c["id"]]
    ec = collections.Counter(s["era"] for s in mine)
    centers.append(dict(id=c["id"], en=c["en"], he=c["he"], lat=c["lat"], lon=c["lon"], region=c["region"], peakEra=c["peakEra"],
                        eraCounts={e: ec[e] for e in ERAS if ec[e]}, totalScholars=len(mine), summary=c["summary"],
                        topScholarIds=[s["id"] for s in mine[:10]], majorWorks=c["majorWorks"][:8]))
migrations = [dict(fromCenterId=a, toCenterId=b, era=e, year=y, label=l) for a, b, e, y, l in sorted(C.MIGRATIONS, key=lambda m: m[3])]

os.makedirs(OUT, exist_ok=True)
for name, obj in dict(scholars=scholars, edges=edges, centers=dict(centers=centers, migrations=migrations), works=list(works.values()), commentaries=comm).items():
    with open(os.path.join(OUT, name + ".json"), "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
report["institution_places"] = institutions
report["people_dropped"] = dict(dropped)
report["counts"] = dict(scholars=len(scholars), edges=len(edges), centers=len(centers), migrations=len(migrations), works=len(works),
                        bases_with_commentaries=len(comm), commentary_entries=sum(map(len, comm.values())))
with open(os.path.join(HERE, "build_report.json"), "w", encoding="utf-8") as f:
    json.dump(report, f, ensure_ascii=False, indent=1)
print(json.dumps(report, ensure_ascii=False, indent=1))
