"""Sligro (groothandel, alleen met pas): de actiefolder 'foodvers' op folder.sligro.nl (Publitas), als pdf met tekst.

sligro.nl/acties.html linkt naar de lopende folders; sligro.nl zelf toont prijzen alleen na inloggen.
Een artikel heeft een titel (13 of groter, vet), omschrijving (7,5) en als laatste een regel met inhoud, oude prijs
en nieuwe prijs: 'Emmer 1 kilo 10.99 9.99'. Staat de nieuwe prijs alleen als grote prijs eronder, dan telt
hij mee als er in dat blok maar één artikel is. Bij twijfel valt het artikel af.
"""
import datetime as dt
import re

from .common import clean, get, norm
from .groothandel import actie, eenduidig, folder_pdf, regels

CHAINS = ["Sligro"]
URL = "https://www.sligro.nl/acties.html"
MAANDEN = {m: i for i, m in enumerate(["januari", "februari", "maart", "april", "mei", "juni", "juli",
                                       "augustus", "september", "oktober", "november", "december"], 1)}
PRIJS = re.compile(r"\d{1,3}\.\d\d")
OVERSLAAN = re.compile(r"^(art\.? ?nr|bijvoorbeeld|bijv\.|diverse soorten|geldig|alleen )", re.I)


def looptijd(tekst: str) -> tuple[str, str]:
    """'Geldig van donderdag 3 december t/m donderdag 24 december 2026' -> begin- en einddatum."""
    m = re.search(r"geldig van (?:[a-z]+dag )?(\d{1,2}) ([a-z]+)(?: \d{4})? t/m (?:[a-z]+dag )?(\d{1,2}) ([a-z]+) (\d{4})",
                  re.sub(r"\s+", " ", tekst.lower()))
    if not m or m[2] not in MAANDEN or m[4] not in MAANDEN:
        raise ValueError("geen looptijd in de folder van Sligro")
    m1, m2, j = MAANDEN[m[2]], MAANDEN[m[4]], int(m[5])
    return dt.date(j - (m1 > m2), m1, int(m[1])).isoformat(), dt.date(j, m2, int(m[3])).isoformat()


def _groot(r: list[dict]) -> list[dict]:
    """Grote prijzen: '9' '.' '99'."""
    uit = []
    for g in r:
        if g["size"] < 30 or not re.fullmatch(r"\d{1,3}", g["text"].strip()):
            continue
        c = [x for x in r if re.fullmatch(r"\d\d", x["text"].strip()) and x["size"] < g["size"] * 0.7
             and abs(x["top"] - g["top"]) < 3 and -5 < x["x0"] - g["x1"] < 16]
        if len(c) == 1:
            uit.append({"p": float(f"{g['text'].strip()}.{c[0]['text'].strip()}"), "x0": g["x0"], "top": g["top"]})
    return uit


def lees_pagina(r: list[dict]) -> list[dict]:
    """Regels van één pagina -> [{naam, maat, oud, x}] (prijzen zonder btw)."""
    vet = lambda x: "Bold" in x["font"]  # noqa: E731
    klein = [x for x in r if 5.5 < x["size"] < 8.5]
    nieuw = [x for x in r if 10.5 < x["size"] < 12.5 and vet(x) and PRIJS.fullmatch(x["text"].strip())]
    titels = sorted((x for x in r if 12.5 < x["size"] < 22 and "Univers" in x["font"] and vet(x)
                     and x["text"].strip().lower() != "vanaf" and not PRIJS.fullmatch(x["text"].strip())),
                    key=lambda x: (round(x["x0"]), x["top"]))
    blokken = []
    for t in titels:
        v = blokken[-1] if blokken else None
        if v and abs(v["x0"] - t["x0"]) < 2 and 0 < t["top"] - v["y"] < t["size"] * 1.3:
            v["titel"], v["y"] = f"{v['titel']} {t['text']}", t["top"]
        else:
            blokken.append({"titel": t["text"], "x0": t["x0"], "y": t["top"], "size": t["size"]})
    groot, uit = _groot(r), []
    for v in blokken:
        y, tekst, gevonden, gat = v["y"], [], [], v["size"] + 10
        while True:
            onder = [x for x in klein if abs(x["x0"] - v["x0"]) < 2 and 5 < x["top"] - y < gat]
            if not onder:
                break
            eerste = min(onder, key=lambda x: x["top"])
            y, gat, rij = eerste["top"], 15, [eerste]
            for x in sorted((x for x in klein if abs(x["top"] - y) < 1.5 and x["x0"] > eerste["x0"]), key=lambda x: x["x0"]):
                if x["x0"] - rij[-1]["x1"] > 4:
                    break
                rij.append(x)
            oud = [x for x in rij if vet(x) and PRIJS.fullmatch(x["text"].strip())]
            los = clean(re.sub(r"Art\.? ?nr\.? ?\d+|(?<![\d.])\d+\.\d\d(?!\d)", " ", "".join(x["text"] for x in rij if x not in oud))).strip(" -,")
            if not oud:
                if not OVERSLAAN.match(los) and not re.fullmatch(r"[\d\s]*", los):
                    tekst.append(los)
                continue
            n = [x for x in nieuw if -1.5 < y - x["top"] < 5 and -3 < x["x0"] - rij[-1]["x1"] < 14]
            gevonden.append({"titel": v["titel"], "tekst": tekst, "maat": los, "oud": min(float(x["text"]) for x in oud),
                             "x": float(n[0]["text"]) if len(n) == 1 else None, "y": y})
            tekst = []
        zonder = [g for g in gevonden if not g["x"]]
        if len(gevonden) == 1 and zonder:
            p = [g for g in groot if abs(g["x0"] - v["x0"]) < 9 and 8 < g["top"] - gevonden[0]["y"] < 32]
            if len(p) == 1:
                gevonden[0]["x"] = p[0]["p"]
        uit += [g for g in gevonden if g["x"] and 0.3 < g["x"] / g["oud"] < 1]
    return uit


def naam(g: dict) -> str:
    """Titel plus omschrijving, zonder dubbele woorden ('Tonijnsteaks' + 'Tonijnsteaks, 2 stuks')."""
    titel, tekst = re.sub(r"(?<=[a-z])- (?!of |en )(?=[a-z])", "", clean(g["titel"])), clean(" ".join(g["tekst"]))
    eerste = (norm(tekst).split() or [""])[0]
    if eerste and eerste in norm(titel).split() and len(norm(titel).split()) == 1:
        return tekst
    return f"{titel} {tekst}".strip()


def fetch():
    import pdfplumber  # alleen hier nodig

    links = sorted(set(re.findall(r'https://folder\.sligro\.nl/foodvers[^"/?#]*', get(URL))))
    if not links:
        raise ValueError("geen folder 'foodvers' op sligro.nl/acties.html")
    uit = []
    for link in links:
        artikelen, periode = [], None
        with pdfplumber.open(folder_pdf(link)) as doc:
            for page in doc.pages:
                r = regels(page)
                artikelen += lees_pagina(r)
                if not periode:
                    try:
                        periode = looptijd(" ".join(x["text"] for x in r))
                    except ValueError:
                        pass
                page.close()
        if not periode:
            raise ValueError("geen looptijd in de folder van Sligro")
        uit += [actie("Sligro", naam(g), g["maat"], g["x"], *periode, oud=g["oud"]) for g in artikelen]
    return eenduidig(uit)
