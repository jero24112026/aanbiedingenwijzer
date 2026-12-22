"""Hanos (groothandel, alleen met pas): de actiefolder ('Courant') op folders.hanos.nl (Publitas), als pdf met tekst.

hanos.nl/nl/folders linkt naar de lopende Courant; hanos.nl zelf toont prijzen alleen na inloggen.
De folder heeft een vaste opmaak: titel (10, vet), regels eronder (8) met het artikelnummer, en rechts
de prijs in twee stukken ('99,' en '75'), met de onderkant gelijk aan de laatste regel van het vak.
Alleen een prijs die precies zo bij één vak past telt mee; bij twijfel valt het artikel af.

Prijzen zijn zonder btw (en zonder statiegeld en verbruiksbelasting). `p` is mét btw, `x` zonder.
"""
import datetime as dt
import re

from .common import clean, get
from .groothandel import actie, eenduidig, folder_pdf, regels

CHAINS = ["Hanos"]
URL = "https://www.hanos.nl/nl/folders"
MAANDEN = {m: i for i, m in enumerate(["januari", "februari", "maart", "april", "mei", "juni", "juli",
                                       "augustus", "september", "oktober", "november", "december"], 1)}
ID = re.compile(r"\b(\d{7,8})\b")
MAAT = re.compile(r"^(circa|per|zak|doos|bak|pot|fles|pak|tray|krat|stuk|blik|bus|emmer|knijpfles|can|box|cup|rol|reep|silo|"
                  r"poeder|spuitbus|taartpunt|mand|tube)\b.*\d|\d\s*(gram|kilo|ml|cl|liter|stuks)\b", re.I)


def looptijd(tekst: str) -> tuple[str, str]:
    """'VAN 14 DECEMBER TOT EN MET 31 DECEMBER 2026' -> begin- en einddatum."""
    m = re.search(r"van (\d{1,2}) ([a-z]+)(?: (\d{4}))? (?:tot en met|t/m) (\d{1,2}) ([a-z]+) (\d{4})", tekst.lower())
    if not m or m[2] not in MAANDEN or m[5] not in MAANDEN:
        raise ValueError("geen looptijd in de folder van Hanos")
    m1, m2, j2 = MAANDEN[m[2]], MAANDEN[m[5]], int(m[6])
    j1 = int(m[3]) if m[3] else j2 - (m1 > m2)
    return dt.date(j1, m1, int(m[1])).isoformat(), dt.date(j2, m2, int(m[4])).isoformat()


def _prijzen(r: list[dict]) -> list[dict]:
    uit = []
    for g in r:
        if g["size"] < 25 or not re.fullmatch(r"\d{1,3},", g["text"]):
            continue
        c = [x for x in r if re.fullmatch(r"\d\d", x["text"]) and 15 < x["size"] < g["size"]
             and abs(x["top"] - g["top"]) < 3 and -14 < x["x0"] - g["x1"] < 4]
        if len(c) != 1:
            continue
        label = " ".join(x["text"].strip() for x in r if x["size"] < 11 and 5 < g["top"] - x["top"] < 20
                         and abs(x["x1"] - c[0]["x1"]) < 8)
        # Onderkant van de prijs = de laatste regel van het vak.
        uit.append({"p": float(g["text"].replace(",", ".") + c[0]["text"]), "x0": g["x0"],
                    "y": g["top"] + g["size"] * 0.62 - 2, "label": label.strip()})
    return uit


def _vakken(r: list[dict]) -> list[dict]:
    klein = [x for x in r if 7 < x["size"] < 9]
    titels = sorted((x for x in r if 9.5 < x["size"] < 10.5 and x["font"].endswith("-Bold")
                     and not re.fullmatch(r"[\d,.]+", x["text"])), key=lambda x: (x["x0"], x["top"]))
    vakken = []
    for t in titels:
        v = vakken[-1] if vakken else None
        if v and abs(v["x0"] - t["x0"]) < 2 and 0 < t["top"] - v["y"] < 14:
            v["titel"] += " " + t["text"]
            v["y"], v["x1"] = t["top"], max(v["x1"], t["x1"])
        else:
            vakken.append({"titel": t["text"], "x0": t["x0"], "x1": t["x1"], "y": t["top"], "y0": t["top"]})
    for v in vakken:
        merk = [x for x in klein if abs(x["x0"] - v["x0"]) < 2 and 7 < v["y0"] - x["top"] < 13 and x["font"].endswith("-Md")]
        v["merk"] = merk[0]["text"] if merk else ""
        v["regels"] = []
        while True:
            rij = sorted((x for x in klein if 7 < x["top"] - v["y"] < 16 and -2 < x["x0"] - v["x0"] < 215
                          and x["font"].endswith(("-Bk", "-Bold"))), key=lambda x: (round(x["top"]), x["x0"]))
            rij = [x for x in rij if abs(x["top"] - rij[0]["top"]) < 2]
            if not rij or abs(rij[0]["x0"] - v["x0"]) > 9:
                break
            deel = [rij[0]]
            for x in rij[1:]:  # alleen wat direct aansluit, niet de buurkolom
                if x["x0"] - deel[-1]["x1"] > 6:
                    break
                deel.append(x)
            v["regels"].append("".join(x["text"] for x in deel).strip())
            v["y"], v["x1"] = rij[0]["top"], max(v["x1"], deel[-1]["x1"])
    return [v for v in vakken if any(ID.search(x) for x in v["regels"])]


def _artikelen(v: dict, p: dict) -> list[dict]:
    basis = clean(f"{v['merk']} {v['titel']}")
    los, soorten = [], []  # gewone regels, en (soort, eigen prijs) per opsomming
    for r in v["regels"]:
        m = re.match(r"(•?)\s*(.*?)\s*\|?\s*(?:\d{7,8})?\s*(\d{1,4},\d\d)?$", r)
        tekst, prijs = m[2], float(m[3].replace(",", ".")) if m[3] else None
        if m[1] or prijs:
            soorten.append((tekst, prijs))
        elif tekst and not re.match(r"onder andere", tekst, re.I):
            los.append(tekst)
    maten = [x for x in los if MAAT.search(x)]
    extra = [x for x in los if x not in maten]
    kilo = "per kilo" in p["label"]
    oud = re.search(r"\d{1,3},\d\d", p["label"])
    oud = float(oud[0].replace(",", ".")) if oud else None

    def maak(soort, maat, x, deal="Folderprijs"):
        if kilo:
            maat = "per kilo" + (f" ({maat})" if maat and maat.lower() != "per kilo" else "")
        return {"naam": clean(" ".join([basis, *extra[:1], soort])), "maat": maat, "x": x, "oud": oud if x == p["p"] else None, "deal": deal}

    if any(x for _, x in soorten):  # elke soort een eigen prijs
        uit = []
        for s, x in soorten:
            if not x:
                continue
            m = re.match(r"(.*?)(?:\s+-\s+)?((?:zak|doos|bak|pot|fles|pak|blik|bus|emmer|cup|rol|stuk|silo|krimp\w*) \d.*)$", s, re.I)
            uit.append(maak(m[1], m[2], x) if m else maak(s, maten[0] if len(maten) == 1 else "", x))
        return uit
    if len(maten) > 1 and "vanaf" in p["label"]:
        return []  # welke maat bij de prijs hoort staat er niet bij
    return [maak(" of ".join(s for s, _ in soorten[:3]), maten[-1] if maten else "", p["p"],
                 "Folderprijs vanaf" if "vanaf" in p["label"] else "Folderprijs")]


def lees_pagina(r: list[dict]) -> list[dict]:
    """Regels van één pagina -> [{naam, maat, x, oud, deal}] (prijzen zonder btw)."""
    vakken, uit = _vakken(r), []
    per_vak: dict[int, list] = {}
    for p in _prijzen(r):
        links = [i for i, v in enumerate(vakken) if v["x1"] - 12 < p["x0"] and p["x0"] - v["x0"] < 330 and abs(v["y"] - p["y"]) < 5]
        if links:
            per_vak.setdefault(max(links, key=lambda i: vakken[i]["x0"]), []).append(p)
    for i, prijzen in per_vak.items():
        if len(prijzen) == 1:
            uit += _artikelen(vakken[i], prijzen[0])
    return uit


def fetch():
    import pdfplumber  # alleen hier nodig

    # De nieuwste Courant staat bovenaan.
    links = [u for u in dict.fromkeys(re.findall(r'https://folders\.hanos\.nl/courant_[^"/?#]*', get(URL))) if "non_food" not in u]
    if not links:
        raise ValueError("geen Courant op hanos.nl/nl/folders")
    artikelen, periode = [], None
    with pdfplumber.open(folder_pdf(links[0])) as doc:
        for page in doc.pages:
            r = regels(page)
            artikelen += lees_pagina(r)
            if not periode:
                try:
                    periode = looptijd(" ".join(x["text"].strip() for x in r))
                except ValueError:
                    pass
            page.close()
    if not periode:
        raise ValueError("geen looptijd in de folder van Hanos")
    uit = [actie("Hanos", g["naam"], g["maat"], g["x"], *periode, oud=g["oud"], deal=g["deal"]) for g in artikelen]
    return eenduidig(uit)
