#!/usr/bin/env python3
"""Turn the modalities spreadsheet into the data the mandala loads.

    python3 build.py                      # reads data/modalities.csv
    python3 build.py path/to/sheet.xlsx   # or another .xlsx
    python3 build.py path/to/sheet.csv    # or a CSV export of the Modalities tab

It writes two files with the same content:
    modalities.json  the data, for any page or tool that wants it
    modalities.js    the same data as a script, so the mandala also opens straight from a folder

The spreadsheet is the source of truth. Nothing here rewrites its text, apart from the small
wording changes in PUBLIC below, which keep course-only words and link notes off the public page. The only things
added are an id for each modality and the "who it is for" groups the filter uses (see WHO below).
The sheet's source column is not used: the mandala does not list references.
Uses only the Python standard library.
"""
import csv, json, re, sys, zipfile, xml.etree.ElementTree as ET
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEFAULT = HERE / "data" / "modalities.csv"
TYPES_CSV = HERE / "data" / "types.csv"
# Longer "What a session looks like" text drawn from the Module 12 readings, drafted for review.
# A row here replaces the spreadsheet's text for that modality. Delete a row to go back to the sheet.
SESSIONS_CSV = HERE / "data" / "sessions.csv"
# Fuller "Explore it yourself" text drawn from the Module 12 readings, drafted for review. Works the same way.
SELFHELP_CSV = HERE / "data" / "selfhelp.csv"
# Words a reader can tap for a short definition, drafted for review. Each card underlines the first use of each word.
GLOSSARY_CSV = HERE / "data" / "glossary.csv"
REFS_CSV = HERE / "data" / "references.csv"       # the articles listed under References in About
# A fuller opening paragraph for each card, drafted for review. It replaces the card's one-line definition
# and the "in plain words" box. The short definition still shows when hovering over a petal.
OVERVIEW_CSV = HERE / "data" / "overview.csv"
# Extra "When it may fit" stages, such as preconception, added after the spreadsheet. Columns: Modality, Stage, Note.
# A row adds that stage to the modality (or replaces its note if the sheet already has one).
STAGES_CSV = HERE / "data" / "stages.csv"
# Single cells changed after the spreadsheet. Columns: Modality, Column (as named in the sheet), New text, Why.
EDITS_CSV = HERE / "data" / "edits.csv"
# Other types a modality draws on, beyond its main type, most significant first. Columns: Modality, Also draws on (types joined by |), Support, Evidence.
ALSO_CSV = HERE / "data" / "alsotypes.csv"
# Why each type fits each modality, shown when hovering over its outer petals. Columns: Modality, Type, Why it fits, Drawn from.
WHY_CSV = HERE / "data" / "typewhy.csv"
# Where fathers and partners fit, beyond the sheet's own words: healing their own birth story, taking part with the family, or both.
# Columns: Modality, How fathers and partners fit, Line shown on the card (blank where the sheet already names them).
FATHERS_CSV = HERE / "data" / "fathers.csv"
# The "What brings you here?" bank: concerns a person may come with, each linked only to modalities whose own card names it.
# Columns: Group (the heading it sits under), Concern, Modalities (separated by |), Drawn from (the card lines each link comes from).
CONCERNS_CSV = HERE / "data" / "concerns.csv"
# The earlier time each modality helps heal, for "Time you want to heal" on the What brings you here tab.
# Different from the stages, which are where the person is now. Columns: Modality, Time it heals (separated by |), Drawn from, Note.
HEALTIMES_CSV = HERE / "data" / "healtimes.csv"
HEAL_TIMES = ["In the womb", "Birth and just after", "Early childhood"]

STAGES = ["Preconception", "Pregnancy", "Birth", "Fourth trimester", "Early childhood", "Adulthood"]
TYPES = ["Somatic", "Relational", "Sound", "Contemplative", "Energetic", "Hypnotic", "Memory reprocessing"]   # order around the wheel

# The "who it is for" filter. The card always shows the spreadsheet's own words; these groups only
# decide which filter buttons a modality answers to. A modality can belong to several.
# Each group lists the words (regular expressions) that place a modality in it. Edit freely.
# "Who it is for" groups, in the order of the Module 12 objective (families, mothers, fathers, babies), then children and adults.
# Each is matched against the sheet's own words; "Fathers and partners" only where the sheet names them.
WHO = [
    ("family",  "Families",             [r"\bfamil(y|ies)\b", r"\bparents?\b"]),
    ("mother",  "Mothers",              [r"\bmothers?\b", r"\bpregnant\b", r"\bpostpartum\b"]),
    ("partner", "Fathers and partners", [r"\bpartners?\b", r"\bfathers?\b", r"\bcouples?\b"]),
    ("baby",    "Babies",               [r"\bfetus\b", r"\bprenates?\b", r"\bnewborns?\b", r"\bpreterm\b", r"\bbab(y|ies)\b", r"\binfants?\b"]),
    ("child",   "Children",             [r"\bchild(ren)?\b"]),
    ("adult",   "Adults",               [r"\badults?\b"]),
]

FIELDS = {   # spreadsheet column -> key in the data
    "Modality": "name",
    "Definition": "definition",
    "Type": "type",
    "Who it is for": "who",
    "What it addresses": "addresses",
    "For the educator: in plain words": "plain",
    "Who can practice it": "practitioner",
    "Self-help elements": "selfHelp",
    "Find a practitioner": "find",
    "My referrals": "myReferrals",
    "What a session looks like": "session",
    "Questions a family might ask": "questions",
    "How to offer it": "offer",
    "Be careful about": "careful",
    "Reach out if": "reachOut",
    "Founder or key figures": "founder",
    "Origin": "origin",
}
# Other names a column may carry in the spreadsheet.
ALIASES = {}

# The mandala is public, so a few course-only words in the sheet are shown in general terms,
# and the sheet's notes about where a link came from or whether it was checked are left out.
PUBLIC = [
    (r"\(module presenters\)", "(course presenters)"),
    (r"\s*\(from (?:module|course) notes[^()]*\)", ""),
    (r"\s*\(not verified\)", ""),
    (r"\s*Not verified against the source\.?", ""),
    (r"\bNot verified\.?\s*", ""),
]
REQUIRED = [c for c in FIELDS if c not in ("Reach out if", "My referrals")] + [f"When it fits: {s}" for s in STAGES]


def read_xlsx(path, name="Modalities", fallback=True):
    """One sheet of an .xlsx file, as a list of rows: the sheet called `name`, else the first sheet
    (or None when fallback is off)."""
    ns = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
          "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships"}
    m = "{%s}" % ns["m"]
    z = zipfile.ZipFile(path)
    shared = []
    if "xl/sharedStrings.xml" in z.namelist():
        for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", ns):
            shared.append("".join(t.text or "" for t in si.iter(m + "t")))
    wb = ET.fromstring(z.read("xl/workbook.xml"))
    rels = {r.get("Id"): r.get("Target") for r in ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))}
    sheets = {s.get("name"): s for s in wb.find("m:sheets", ns)}
    first = sheets.get(name) or (next(iter(sheets.values())) if fallback else None)
    if first is None:
        return None
    target = rels[first.get("{%s}id" % ns["r"])].lstrip("/")
    target = target if target.startswith("xl/") else "xl/" + target

    def col(ref):
        n = 0
        for ch in re.match(r"[A-Z]+", ref).group():
            n = n * 26 + ord(ch) - 64
        return n - 1

    rows = []
    for row in ET.fromstring(z.read(target)).iter(m + "row"):
        vals = {}
        for c in row.findall("m:c", ns):
            t, v = c.get("t"), c.find("m:v", ns)
            if t == "s" and v is not None:
                vals[col(c.get("r"))] = shared[int(v.text)]
            elif t == "inlineStr":
                vals[col(c.get("r"))] = "".join(x.text or "" for x in c.iter(m + "t"))
            elif v is not None:
                vals[col(c.get("r"))] = v.text
        if vals:
            rows.append([vals.get(i, "") for i in range(max(vals) + 1)])
    return rows


def read_csv(path):
    with open(path, encoding="utf-8-sig", newline="") as fh:
        return list(csv.reader(fh))


def type_info(src):
    """A short description of each type, shown when someone hovers over that type on the wheel.
    It comes from a "Types" tab in the spreadsheet if there is one, else from data/types.csv.
    Either needs the columns "Type" and "Description", one row per type."""
    rows = read_xlsx(src, "Types", fallback=False) if src.suffix.lower() == ".xlsx" else None
    if not rows and TYPES_CSV.exists():
        rows = read_csv(TYPES_CSV)
    if not rows:
        return {}
    head = [h.strip() for h in rows[0]]
    if "Type" not in head or "Description" not in head:
        return {}
    ti, di = head.index("Type"), head.index("Description")
    return {r[ti].strip(): r[di].strip() for r in rows[1:] if len(r) > max(ti, di) and r[ti].strip() and r[di].strip()}


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def main():
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT
    rows = read_xlsx(src) if src.suffix.lower() == ".xlsx" else read_csv(src)
    head = [h.strip() for h in rows[0]]
    for name, others in ALIASES.items():
        head = [name if h in others else h for h in head]
    missing = [c for c in REQUIRED if c not in head]
    if missing:
        sys.exit(f"Missing columns in {src.name}: {', '.join(missing)}")

    problems_early = []
    def overlay(path):
        found = {}
        if path.exists():
            for sr in read_csv(path)[1:]:
                if len(sr) > 1 and sr[0].strip() and sr[1].strip():
                    found[sr[0].strip()] = sr[1].strip()
        return found
    def glossary():
        if not GLOSSARY_CSV.exists():
            return []
        found = []
        for g in read_csv(GLOSSARY_CSV)[1:]:
            g = [x.strip() for x in g] + ["", "", ""]
            if g[0] and g[2]:
                forms = [g[0]] + [f.strip() for f in g[1].split("|") if f.strip()]
                found.append({"term": g[0], "forms": forms, "def": g[2]})
        return found
    def references(names):
        # the Module 12 articles, each with the modalities whose cards draw on it
        if not REFS_CSV.exists():
            return []
        found = []
        for rr in read_csv(REFS_CSV)[1:]:
            rr = [x.strip() for x in rr] + ["", "", ""]
            if not rr[0]:
                continue
            cited = [c.strip() for c in rr[2].split("|") if c.strip()]
            for c in cited:
                if c not in names:
                    problems_early.append(f'data/references.csv: "{c}" is not a modality name')
            found.append({"cite": rr[0], "url": rr[1], "citedIn": [c for c in cited if c in names]})
        return found
    also = {}
    if ALSO_CSV.exists():
        for ar in read_csv(ALSO_CSV)[1:]:
            ar = [x.strip() for x in ar] + ["", ""]
            if ar[0] and ar[1]:
                also[ar[0]] = [t.strip() for t in ar[1].split("|") if t.strip()]
    fathers = {}
    if FATHERS_CSV.exists():
        for fr in read_csv(FATHERS_CSV)[1:]:
            fr = [x.strip() for x in fr] + ["", ""]
            if fr[0]:
                fathers[fr[0]] = fr[2]
    why = {}
    if WHY_CSV.exists():
        for wr in read_csv(WHY_CSV)[1:]:
            wr = [x.strip() for x in wr] + ["", ""]
            if wr[0] and wr[1] and wr[2]:
                why.setdefault(wr[0], {})[wr[1]] = wr[2]
    sessions = overlay(SESSIONS_CSV)
    selfhelp = overlay(SELFHELP_CSV)
    overview = overlay(OVERVIEW_CSV)
    edits = {}
    if EDITS_CSV.exists():
        for er in read_csv(EDITS_CSV)[1:]:
            er = [x.strip() for x in er] + ["", "", ""]
            if er[0] and er[1] and er[2]:
                if er[1] not in FIELDS:
                    problems_early.append(f'data/edits.csv: "{er[1]}" is not a column of the sheet')
                else:
                    edits.setdefault(er[0], {})[FIELDS[er[1]]] = er[2]
    extra_stages = {}
    if STAGES_CSV.exists():
        for sr in read_csv(STAGES_CSV)[1:]:
            sr = [x.strip() for x in sr] + ["", "", ""]
            if sr[0] and sr[1] and sr[2]:
                if sr[1] not in STAGES:
                    problems_early.append(f'data/stages.csv: "{sr[1]}" is not one of {", ".join(STAGES)}')
                else:
                    extra_stages.setdefault(sr[0], {})[sr[1]] = sr[2]

    problems, out = problems_early, []
    for r in rows[1:]:
        r = [x.strip() for x in r] + [""] * (len(head) - len(r))
        rec = dict(zip(head, r))
        if not rec["Modality"]:
            continue
        m = {"id": slug(rec["Modality"])}
        for column, key in FIELDS.items():
            text = rec.get(column, "")
            for pat, plain in PUBLIC:
                text = re.sub(pat, plain, text, flags=re.I)
            m[key] = text.strip()
        if m["name"] in sessions:
            m["session"] = sessions.pop(m["name"])
        m.update(edits.pop(m["name"], {}))
        m["overview"] = overview.pop(m["name"], "")
        m["alsoTypes"] = also.pop(m["name"], [])
        for t in m["alsoTypes"]:
            if t not in TYPES or t == m["type"]:
                problems_early.append(f'data/alsotypes.csv: {m["name"]}: "{t}" is not another of {", ".join(TYPES)}')
        m["alsoTypes"] = [t for t in m["alsoTypes"] if t in TYPES and t != m["type"]]   # kept in the order given: most significant first
        m["typeWhy"] = why.pop(m["name"], {})
        for t in [m["type"]] + m["alsoTypes"]:
            if t not in m["typeWhy"]:
                problems_early.append(f'data/typewhy.csv: no line for {m["name"]} / {t}')
        for t in m["typeWhy"]:
            if t != m["type"] and t not in m["alsoTypes"]:
                problems_early.append(f'data/typewhy.csv: {m["name"]} has a line for {t}, which is not one of its types')
        if m["name"] in selfhelp:
            m["selfHelp"] = selfhelp.pop(m["name"])
        added = extra_stages.pop(m["name"], {})
        m["stages"] = [{"stage": s, "text": added.get(s) or rec[f"When it fits: {s}"]} for s in STAGES if added.get(s) or rec[f"When it fits: {s}"]]
        m["whoGroups"] = [k for k, _, pats in WHO if any(re.search(p, m["who"], re.I) for p in pats)]
        if m["name"] in fathers:
            line = fathers.pop(m["name"])
            if line:
                m["fathers"] = line
            if "partner" not in m["whoGroups"]:
                m["whoGroups"] = [k for k, _, _ in WHO if k in m["whoGroups"] or k == "partner"]
        # One rule for the adult groups, so they nest: Adults (anyone healing their own early story, the Adulthood ring)
        # sit inside Fathers and partners, which sit inside Mothers.
        g = set(m["whoGroups"])
        if any(st["stage"] == "Adulthood" for st in m["stages"]):
            g.add("adult")
        if "adult" in g:
            g.add("partner")
        if "partner" in g:
            g.add("mother")
        m["whoGroups"] = [k for k, _, _ in WHO if k in g]
        if m["type"] not in TYPES:
            problems.append(f'{m["name"]}: type "{m["type"]}" is not one of {", ".join(TYPES)}')
        if not m["stages"]:
            problems.append(f'{m["name"]}: no "When it fits" column is filled in')
        if not m["whoGroups"]:
            problems.append(f'{m["name"]}: no "who it is for" group matched "{m["who"]}"')
        out.append(m)

    # concerns: each modality gets the ids of the concerns that list it
    concerns = []
    if CONCERNS_CSV.exists():
        names = {m["name"]: m for m in out}
        for cr in read_csv(CONCERNS_CSV)[1:]:
            cr = [x.strip() for x in cr] + ["", "", ""]
            group, label, mods = cr[0], cr[1], cr[2]
            if not label:
                continue
            cid = re.sub(r"[^a-z0-9]+", "-", label.lower()).strip("-")
            concerns.append({"id": cid, "label": label, "group": group})
            for n in [x.strip() for x in mods.split("|") if x.strip()]:
                if n in names:
                    names[n].setdefault("concerns", []).append(cid)
                else:
                    problems.append(f'data/concerns.csv: "{label}" lists no modality named "{n}"')
    for m in out:
        m.setdefault("concerns", [])
    heal = {}
    if HEALTIMES_CSV.exists():
        for hr in read_csv(HEALTIMES_CSV)[1:]:
            hr = [x.strip() for x in hr] + ["", ""]
            if hr[0]:
                heal[hr[0]] = [t.strip() for t in hr[1].split("|") if t.strip()]
    for m in out:
        m["healTimes"] = heal.pop(m["name"], [])
        for t in m["healTimes"]:
            if t not in HEAL_TIMES:
                problems.append(f'data/healtimes.csv: {m["name"]}: "{t}" is not one of {", ".join(HEAL_TIMES)}')
    for name in heal:
        problems.append(f'data/healtimes.csv: no modality named "{name}"')

    data = {
        "source": src.name,
        "stages": STAGES,
        "types": TYPES,
        "who": [{"id": k, "label": label} for k, label, _ in WHO],
        "concerns": concerns,
        "healTimes": HEAL_TIMES,
        "typeInfo": type_info(src),
        "hasReachOut": "Reach out if" in head,
        "glossary": glossary(),
        "references": references({m["name"] for m in out}),
        "modalities": out,
    }
    text = json.dumps(data, ensure_ascii=False, indent=1)
    (HERE / "modalities.json").write_text(text + "\n", encoding="utf-8")
    (HERE / "modalities.js").write_text(
        "/* Built from the modalities spreadsheet by build.py. Do not edit by hand; edit the sheet and rebuild. */\n"
        "window.MODALITIES = " + text + ";\n", encoding="utf-8")

    print(f"Read {len(out)} modalities from {src.name}.")
    for m in out:
        groups = ", ".join(label for k, label, _ in WHO if k in m["whoGroups"])
        print(f'  {m["name"]}  [{m["type"]}]  who: {groups}')
    if not data["typeInfo"]:
        print('Note: no type descriptions found (a "Types" tab or data/types.csv).')
    if not data["hasReachOut"]:
        print('Note: no "Reach out if" column yet. Each card shows a placeholder for it.')
    if len(out) != 20:
        problems.append(f"Expected 20 modalities, found {len(out)}")
    for name in fathers:
        problems.append(f'data/fathers.csv: no modality named "{name}"')
    for name in sessions:
        problems.append(f'data/sessions.csv: no modality named "{name}"')
    for name in why:
        problems.append(f'data/typewhy.csv: no modality named "{name}"')
    for name in also:
        problems.append(f'data/alsotypes.csv: no modality named "{name}"')
    for name in edits:
        problems.append(f'data/edits.csv: no modality named "{name}"')
    for name in extra_stages:
        problems.append(f'data/stages.csv: no modality named "{name}"')
    for name in overview:
        problems.append(f'data/overview.csv: no modality named "{name}"')
    for name in selfhelp:
        problems.append(f'data/selfhelp.csv: no modality named "{name}"')
    for p in problems:
        print("Check:", p)


if __name__ == "__main__":
    main()
