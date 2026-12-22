#!/usr/bin/env python3
"""Assert the integrity of public/data/*.json and print a summary. Exit code 1 on any failure."""
import collections, gzip, json, math, os, re, sys

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "data")
FILES = ["scholars", "edges", "centers", "works", "commentaries"]
ERAS = {"Tannaim", "Amoraim", "Geonim", "Rishonim", "Acharonim", "Modern"}
fails, checks = [], 0


def check(ok, msg):
    global checks
    checks += 1
    if not ok:
        fails.append(msg)


def bad_const(x):
    raise ValueError(f"non-finite number {x} in JSON")


raw = {f: open(os.path.join(D, f + ".json"), "rb").read() for f in FILES}
S, E, Z, W, K = (json.loads(raw[f], parse_constant=bad_const) for f in FILES)
centers, migr = Z["centers"], Z["migrations"]
num = lambda x: isinstance(x, (int, float)) and not isinstance(x, bool) and math.isfinite(x)  # noqa: E731
norm = lambda s: re.sub(r"[^a-z\u05d0-\u05ea]+", " ", s.lower()).strip()  # noqa: E731


def coords(rows, name, key):
    bad = [r[key] for r in rows if not (num(r.get("lat")) and num(r.get("lon")) and -90 <= r["lat"] <= 90 and -180 <= r["lon"] <= 180
                                        and r["lat"] != 0 and r["lon"] != 0)]
    check(not bad, f"{name}: bad coordinates {bad[:5]}")
    check(all(r.get("cityEn", r.get("en")) and r.get("cityHe", r.get("he")) for r in rows), f"{name}: missing place name")


coords(S, "scholars", "id")
coords(centers, "centers", "id")
coords(W, "works", "id")
coords([c for v in K.values() for c in v], "commentaries", "workId")

# --- scholars
for name, rows in (("scholars", S), ("centers", centers), ("works", W)):
    d = [i for i, n in collections.Counter(r["id"] for r in rows).items() if n > 1]
    check(not d, f"{name}: duplicate ids {d[:5]}")
I, CI, WI = ({r["id"]: r for r in rows} for rows in (S, centers, W))
KEYS = {"id", "en", "he", "aliases", "era", "born", "died", "flourished", "lat", "lon", "cityEn", "cityHe", "centerId", "tier", "bio", "works",
        "sefariaUrl", "wikiUrl", "heWikiUrl"}
yr = lambda x: x is None or (isinstance(x, int) and -200 <= x <= 2026)  # noqa: E731
for s in S:
    i = s["id"]
    check(KEYS <= set(s), f"{i}: missing fields {KEYS - set(s)}")
    check(bool(s["en"]) and isinstance(s["he"], str), f"{i}: name")
    check(s["era"] in ERAS and s["tier"] in (1, 2, 3, 4), f"{i}: era/tier")
    check(yr(s["born"]) and yr(s["died"]), f"{i}: born/died {s['born']} {s['died']}")
    check(isinstance(s["flourished"], int) and -80 <= s["flourished"] <= 2026, f"{i}: flourished {s['flourished']}")
    check(s["born"] is None or s["died"] is None or 10 <= s["died"] - s["born"] <= 121, f"{i}: lifespan {s['born']}-{s['died']}")
    check(len(s["aliases"]) <= 6 and len(s["works"]) <= 8, f"{i}: too many aliases/works")
    check(15 <= len(s["bio"]) <= 560, f"{i}: bio length {len(s['bio'])}")
    check(s["centerId"] is None or s["centerId"] in CI, f"{i}: unknown center {s['centerId']}")
    for u in ("sefariaUrl", "wikiUrl", "heWikiUrl"):
        check(s[u] is None or re.match(r"https://(www\.sefaria\.org|en\.wikipedia\.org|he\.wikipedia\.org)/\S+$", s[u]), f"{i}: {u}")
tiers = collections.Counter(s["tier"] for s in S)
check(40 <= tiers[1] <= 60, f"tier 1 size {tiers[1]}")
check(250 <= tiers[2] <= 400, f"tier 2 size {tiers[2]}")
check(tiers[3] >= 1000, f"tier 3 size {tiers[3]}")

# --- canonical figures: id, regex for any duplicate record, born, died, (lat, lon) of main place, a teacher, a student
CANON = [
    ("rabbi-akiva", r"^(rabbi )?aki[vb]a( ben (joseph|yosef))?$", 50, 135, (32.08, 34.83), "yehoshua-ben-chananiah", "rabbi-meir"),
    ("rav-ashi", r"^(rav )?ashi$", 352, 427, (31.88, 44.45), "rav-pappa", "mar-b-rav-ashi"),
    ("saadia-gaon", r"^(rav )?sa.?adia[h]? gaon", 882, 942, (31.88, 44.45), None, None),
    ("rashi", r"^(rashi$|shlomo (ben )?yitzcha[kq]i?$|solomon ben isaac)", 1040, 1105, (48.30, 4.07), None, "simchah-of-vitry"),
    ("rambam", r"^(rambam|maimonides|mos[eh]+[s]? (ben|b) maimon)", 1138, 1204, (30.01, 31.23), None, "avraham-ben-ha-rambam"),
    ("ramban", r"^(ramban|nachmanides|nahmanides|mos[eh]+[s]? ben na[c]?hman)", 1194, 1270, (41.98, 2.82), "azriel-of-gerona", "rashba"),
    ("yosef-karo", r"(joseph|yosef) (ben ephraim )?[ck]aro", 1488, 1575, (32.97, 35.50), None, "moses-alshikh"),
    ("arizal", r"^(arizal|isaac (ben solomon )?luria|yitzchak luria)", 1534, 1572, (32.97, 35.50), "betzalel-ben-abraham-ashkenazi", "chaim-vital"),
    ("vilna-gaon", r"^(vilna gaon|elijah (ben|b) s[h]?(o)?lomo[n]? zalman|the vilna gaon)", 1720, 1797, (54.69, 25.28), None, "chaim-of-volozhin"),
    ("baal-shem-tov", r"^(the )?baal shem tov|^(israel|yisra?oe?l) ben eliezer$", 1698, 1760, (49.44, 27.41), None, "maggid-of-mezeritch"),
    ("chofetz-chaim", r"^ch[ao]fetz chaim|^(yisrael|israel) meir (ha.?[ck]ohen )?kagan", 1838, 1933, (54.05, 25.00), None, None),
    ("rav-soloveitchik", r"^rav soloveitchik|^joseph b.* soloveitchik", 1903, 1993, (42.35, -71.09), None, None),
    ("moshe-feinstein", r"moshe feinstein$", 1895, 1986, (40.71, -73.98), "isser-zalman-meltzer", None),
]
T, U = collections.defaultdict(list), collections.defaultdict(list)
for e in E:
    T[e["to"]].append(e["from"])
    U[e["from"]].append(e["to"])
for i, pat, b, d, at, te, st in CANON:
    s = I.get(i)
    check(s is not None, f"canonical {i} missing")
    if not s:
        continue
    dup = [x["id"] for x in S if x["id"] != i and re.search(pat, norm(x["en"])) and x["flourished"] and abs(x["flourished"] - s["flourished"]) < 60]
    check(not dup, f"canonical {i}: duplicate records {dup}")
    check((s["born"], s["died"]) == (b, d), f"canonical {i}: dates {s['born']}-{s['died']}")
    check(abs(s["lat"] - at[0]) < 0.05 and abs(s["lon"] - at[1]) < 0.05, f"canonical {i}: coordinates")
    check(s["tier"] == 1 and len(s["bio"]) > 100 and s["works"] and s["he"] and s["centerId"], f"canonical {i}: incomplete record")
    check(bool(s["sefariaUrl"]) and bool(s["wikiUrl"]), f"canonical {i}: links")
    check(len(T[i]) + len(U[i]) >= 1, f"canonical {i}: no edges")
    check(te is None or te in T[i], f"canonical {i}: teacher {te} missing")
    check(st is None or st in U[i], f"canonical {i}: student {st} missing")
# one Wikipedia article must not back two tier 1-2 people, and nobody may share name + life dates
for f in ("wikiUrl", "heWikiUrl"):
    d = [u for u, n in collections.Counter(s[f] for s in S if s[f]).items() if n > 1]
    check(not d, f"scholars sharing a {f}: {d[:6]}")
d = [k for k, n in collections.Counter((norm(s["en"]), s["born"], s["died"]) for s in S if s["born"] and s["died"]).items() if n > 1]
check(not d, f"same name and dates: {d[:6]}")

# --- edges
seen = set()
for e in E:
    p = (e["from"], e["to"])
    check(set(e) == {"from", "to", "type"} and e["type"] == "mesorah", f"edge shape {e}")
    check(p[0] in I and p[1] in I, f"edge endpoint missing {p}")
    check(p[0] != p[1], f"self-loop {p}")
    check(p not in seen, f"duplicate edge {p}")
    check((p[1], p[0]) not in seen, f"edge in both directions {p}")
    seen.add(p)
    if p[0] in I and p[1] in I:
        a, b = I[p[0]], I[p[1]]
        check(b["flourished"] - a["flourished"] >= -45 and b["flourished"] - a["flourished"] <= 120, f"implausible edge {p} {a['flourished']}->{b['flourished']}")
        if a["died"] is not None and b["born"] is not None:
            check(a["died"] > b["born"], f"teacher died before student was born {p}")
state = {}


def cyc(n):  # iterative DFS cycle check
    st = [(n, iter(U.get(n, ())))]
    state[n] = 1
    while st:
        v, it = st[-1]
        for w in it:
            if state.get(w) == 1:
                return (v, w)
            if w not in state:
                state[w] = 1
                st.append((w, iter(U.get(w, ()))))
                break
        else:
            state[v] = 2
            st.pop()


for n in list(U):
    if n not in state:
        c = cyc(n)
        check(not c, f"cycle in mesorah graph via {c}")

# --- centers
check(45 <= len(centers) <= 80, f"center count {len(centers)}")
for c in centers:
    mine = [s for s in S if s["centerId"] == c["id"]]
    check(c["totalScholars"] == len(mine) == sum(c["eraCounts"].values()), f"center {c['id']}: counts")
    check(len(mine) > 0, f"center {c['id']}: no scholars")
    check(len(c["topScholarIds"]) <= 10 and all(I.get(i, {}).get("centerId") == c["id"] for i in c["topScholarIds"]), f"center {c['id']}: topScholarIds")
    check(c["peakEra"] in ERAS and len(c["summary"]) > 60 and len(c["majorWorks"]) <= 8 and c["region"], f"center {c['id']}: fields")
for m in migr:
    check(m["fromCenterId"] in CI and m["toCenterId"] in CI and m["era"] in ERAS and m["label"] and isinstance(m["year"], int), f"migration {m}")

# --- works & commentaries
FEATURED = {"torah": "onkelos rashi ibn-ezra ramban rashbam baal-haturim sforno kli-yakar or-hachaim malbim netziv",
            "mishnah": "rambam bartenura tosafot-yom-tov tiferet-yisrael",
            "talmud-bavli": "hilchot-harif rashi tosafot ramban rashba ritva rosh ran-on maharsha maharam pnei-yehoshua",
            "mishneh-torah": "raavad migdal-oz maggid-mishneh kesef-mishneh lechem-mishneh mishneh-lamelech or-sameach chiddushei-rabbeinu-chaim",
            "shulchan-aruch": "rema sma taz shach magen-avraham be-er-hagolah|beer-hagolah biur-hagra ketzot netivot mishnah-berurah aruch-hashulchan",
            "zohar": "pardes-rimonim etz-chaim or-hachamah mikdash-melech sulam"}
check({w["id"] for w in W if w["featured"]} == set(FEATURED), "featured works")
for w in W:
    check(w["title"] and isinstance(w["year"], int), f"work {w['id']}: title/year")
    check(w["authorId"] is None or w["authorId"] in I, f"work {w['id']}: author")
    check(w["commentaryCount"] == len(K.get(w["id"], [])), f"work {w['id']}: commentaryCount")
for b, v in K.items():
    check(b in WI, f"commentaries for unknown work {b}")
    check([c["year"] for c in v] == sorted(c["year"] for c in v), f"{b}: not chronological")
    check(len({c["workId"] for c in v}) == len(v), f"{b}: repeated commentary")
    for c in v:
        check(c["workId"] in WI and c["workId"] != b, f"{b}: unknown/self commentary {c['workId']}")
        check(c["authorId"] is None or c["authorId"] in I, f"{b}: unknown author {c['authorId']}")
        check(c["era"] in ERAS and c["title"] and c["relationship"] and isinstance(c["linkCount"], int), f"{b}: fields {c['workId']}")
slug = lambda t: re.sub(r"[^a-z0-9]+", "-", t.lower().replace("'", "")).strip("-")  # noqa: E731
for b, want in FEATURED.items():
    have = " ".join(slug(c["title"]) for c in K.get(b, []))
    for x in want.split():
        check(any(y in have for y in x.split("|")), f"{b}: expected commentary {x}")

# --- Hebrew names and place names
HEB = re.compile("[\u05d0-\u05ea]")
rows = [c for v in K.values() for c in v]
t12 = [s for s in S if s["tier"] <= 2]
authored = {c["authorId"] or c["authorEn"]: c for c in rows if c["authorEn"]}
bad = [s["id"] for s in t12 if not HEB.search(s["he"])]
check(not bad, f"tier 1-2 without a Hebrew name: {bad[:6]}")
bad = [c["authorEn"] for c in rows if c["authorEn"] and not HEB.search(c["authorHe"])]
check(not bad, f"commentary authors without a Hebrew name: {bad[:6]}")
check(not any(re.search(r"[0-9\u05b0-\u05bd]", s["he"]) for s in S), "Hebrew names with digits or vowel points")
check(all(isinstance(w.get("authorHe"), str) for w in W), "works: authorHe missing")
MEDICAL = re.compile(r"medical cent|hospital|cemeter|clinic|בי?ת[ -]ה?חולים|מרכז רפואי|מרכז הרפואי|בי?ת[ -]ה?קברות|בי?ת[ -]ה?עלמין", re.I)
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "build_report.json"), encoding="utf-8") as f:
    kept = json.load(f)["institution_places"]["unmapped"]
bad = {r["cityEn"] for r in [*S, *W, *rows] if MEDICAL.search(f"{r['cityEn']} {r['cityHe']}") and r["cityEn"] not in kept}
check(not bad, f"hospitals or cemeteries used as cities: {sorted(bad)[:6]}")

# --- size
rs, gs = {f: len(raw[f]) for f in FILES}, {f: len(gzip.compress(raw[f], 9)) for f in FILES}
check(sum(rs.values()) < 8e6, f"raw size {sum(rs.values())}")
check(sum(gs.values()) < 2e6, f"gzip size {sum(gs.values())}")

# --- report
counts = dict(scholars=len(S), edges=len(E), centers=f"{len(centers)} + {len(migr)} migrations", works=len(W), commentaries=f"{len(K)} bases / {sum(map(len, K.values()))}")
print(f"{'file':<14}{'records':>24}{'raw KB':>10}{'gzip KB':>10}")
for f in FILES:
    print(f"{f:<14}{counts[f]:>24}{rs[f] / 1e3:>10.0f}{gs[f] / 1e3:>10.0f}")
print(f"{'TOTAL':<14}{'':>24}{sum(rs.values()) / 1e3:>10.0f}{sum(gs.values()) / 1e3:>10.0f}\n")
print("tiers", dict(sorted(tiers.items())), "| eras", dict(collections.Counter(s["era"] for s in S)))
print("place basis", dict(collections.Counter(s["placeBasis"] for s in S)), "| without Hebrew name", sum(not s["he"] for s in S), "\n")
key = [I[i] for c in centers for i in c["topScholarIds"] if i in I]
print("Hebrew names: " + ", ".join(f"{n} {sum(bool(HEB.search(h)) for h in hs)}/{len(hs)}" for n, hs in (
    ("tier 1-2", [s["he"] for s in t12]), ("commentary authors", [c["authorHe"] for c in authored.values()]),
    ("centers' key scholars", [s["he"] for s in key]), ("all scholars", [s["he"] for s in S]))), "\n")
print(f"{'canonical figure':<48}{'dates':<12}{'city':<22}{'teachers':>9}{'students':>9}")
for i, *_ in CANON:
    if i in I:
        s = I[i]
        print(f"{s['en']:<48}{s['born']}-{s['died']:<7}{s['cityEn']:<22}{len(T[i]):>9}{len(U[i]):>9}")
print("\nfeatured:", ", ".join(f"{b} {len(K.get(b, []))}" for b in FEATURED))
if fails:
    print(f"\nFAILED {len(fails)} of {checks} checks:")
    for m in fails[:40]:
        print("  -", m)
    sys.exit(1)
print(f"\nOK: all {checks} checks passed")
