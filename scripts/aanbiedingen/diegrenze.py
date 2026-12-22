"""Die Grenze: diegrenze.nl/folder linkt naar de folder als pdf met leesbare tekst.

Elke actie is een vak met vaste lettergroottes: naam (circa 19), omschrijving (10), inhoud (10),
'5 voor' (13), prijs (25), 'elders €3.75' (6) en het percentage (13). Een vak herkennen we aan de
prijs; de naam is de dichtstbijzijnde grote regel erboven in dezelfde kolom. Schuine stickers
('OOK LEKKER VOOR DE KERST!') vallen af op hun draaiing.

De doorgestreepte prijs is de prijs 'elders', niet de eigen normale prijs van Die Grenze. Dat staat
daarom in de actietekst. Bij '5 voor 1.00' geldt 'elders' voor alle vijf samen.
"""
import datetime as dt
import io
import re
import urllib.parse
import urllib.request

from .common import UA, classify, clean, eur, get, norm, offer, today

CHAINS = ["Die Grenze"]
URL = "https://diegrenze.nl/folder/"
MONTHS = {m: i for i, m in enumerate(["januari", "februari", "maart", "april", "mei", "juni", "juli",
                                      "augustus", "september", "oktober", "november", "december"], 1)}
# Gebruiksvoorwerpen en kleding horen niet in de app.
NONFOOD = re.compile(r"handschoen|\bmuts|sjaal|sokken|slipper|pantoffel|legging|thermo|kleding|speelgoed|"
                     r"knuffel|lamp|verlichting|batterij|kaars|waxine|\bled\b|deken|plaid|kruik|paraplu|"
                     r"ijskrabber|kussen|warmer|messen|glaasjes|zoutstel")
# Aanvulling op de gewone categorieën: Die Grenze heeft veel parfum en vrij verkrijgbare middelen.
EXTRA = [
    ("dier", re.compile(r"tuinvogel|halsband")),
    ("boodschappen", re.compile(r"popcorn|chips|snoep")),
    ("drogist", re.compile(r"aftershave|eau de|parfum|bodymist|haarwax|gillette|gezicht|tablet|gummies|"
                           r"spiergel|massageolie|wratten|reisziekte|creatine|pharma")),
    ("huishouden", re.compile(r"waspoeder|toiletgel|schoonmaakdoek")),
    ("dranken", re.compile(r"smirnoff|bacardi|chocolademelk|lipton|\bdrink\b")),
]
SIZE = re.compile(r"^[\d.,x\-\s]+\s*(gr|g|kg|ml|cl|l|liter|st|stuks|pack|tabs|rol\w*|meter|m)\b", re.I)


def period(text: str) -> tuple[str, str]:
    """'maandag 21 december t/m zondag 10 januari' -> begin- en einddatum; het jaar volgt uit vandaag."""
    m = re.search(r"(\d{1,2})\s+([a-z]+)\s+t/m\s+(?:[a-z]+\s+)?(\d{1,2})\s+([a-z]+)", text.lower())
    if not m or m.group(2) not in MONTHS or m.group(4) not in MONTHS:
        raise ValueError("geen looptijd in de folder van Die Grenze")
    d1, m1, d2, m2 = int(m.group(1)), MONTHS[m.group(2)], int(m.group(3)), MONTHS[m.group(4)]
    now = dt.date.fromisoformat(today())
    a = min((dt.date(y, m1, d1) for y in (now.year - 1, now.year, now.year + 1)), key=lambda d: abs(d - now))
    b = dt.date(a.year + (m2 < m1), m2, d2)
    return a.isoformat(), b.isoformat()


def _join(cell: list[dict]) -> list[dict]:
    """Plakt stukken van dezelfde regel aan elkaar ('120-' en '200gr')."""
    out: list[dict] = []
    for r in cell:
        v = out[-1] if out else None
        if v and abs(v["top"] - r["top"]) < 1.5 and abs(v["size"] - r["size"]) < 1.5 and 0 <= r["x0"] - v["x1"] + 2 < 6:
            out[-1] = {**v, "text": v["text"] + r["text"], "x1": r["x1"]}
        else:
            out.append(r)
    return out


def parse_page(lines: list[dict]) -> list[dict]:
    """Regels van één pagina ({text, size, x0, x1, top}) -> acties met naam, inhoud, aantal en prijzen."""
    lines = [{**r, "text": clean(r["text"])} for r in lines]
    lines = [r for r in lines if r["text"]]
    prices = [r for r in lines if r["size"] > 22 and re.fullmatch(r"\d+[.,]\d\d", r["text"])]
    out = []
    for pr in prices:
        def in_col(r):  # alles in een vak is rechts uitgelijnd
            return abs(r["x1"] - pr["x1"]) < 45
        names = [r for r in lines if 16 < r["size"] < 22 and in_col(r) and 0 < pr["top"] - r["top"] < 150]
        if not names:
            continue
        name = max(names, key=lambda r: r["top"])
        cell = _join(sorted((r for r in lines if in_col(r) and name["top"] - 30 < r["top"] < pr["top"] + 50), key=lambda r: (round(r["top"]), r["x0"])))
        title = [r["text"] for r in cell if 16 < r["size"] < 22]
        body = [r["text"] for r in cell if 9 < r["size"] < 11.5 and r["top"] < pr["top"]]
        size = next((t for t in reversed(body) if SIZE.match(t)), "")
        desc = " ".join(t for t in body
                        if not SIZE.match(t) and not re.match(r"per stuk|diverse (smaken|soorten|geuren)$", t, re.I))
        n = next(filter(None, (re.fullmatch(r"(\d+) voor", r["text"]) for r in cell if r["top"] < pr["top"])), None)
        was = next(filter(None, (re.match(r"elders\s*€\s*(\d+[.,]\d\d)", r["text"]) for r in cell)), None)
        out.append({"name": " ".join(title).replace("*", "").strip(), "desc": desc, "size": size,
                    "n": int(n.group(1)) if n else 1, "price": float(pr["text"].replace(",", ".")),
                    "elders": float(was.group(1).replace(",", ".")) if was else None})
    return out


def to_offer(x: dict, a: str, b: str) -> dict | None:
    k = norm(f"{x['name']} {x['desc']}")
    if NONFOOD.search(k):
        return None
    n = x["n"]
    deal = f"{n} voor {eur(x['price'])}" if n > 1 else "Actieprijs"
    c = next((c for c, rx in EXTRA if rx.search(k)), None) or classify(k)
    if x["elders"]:
        deal += f" (elders {eur(x['elders'])})"
    return offer("Die Grenze", f"{x['name']} {x['desc']}", x["size"], deal, a, b, c,
                 x["price"] / n, x["elders"] / n if x["elders"] else None)


def _lines(page) -> list[dict]:
    recht = page.filter(lambda o: o["object_type"] != "char" or (abs(o["matrix"][1]) < 0.01 and o["matrix"][0] > 0))
    return recht.extract_words(extra_attrs=["size"], keep_blank_chars=True, x_tolerance=2)


def fetch():
    import pdfplumber  # alleen hier nodig

    links = re.findall(r'href="([^"]+\.pdf)"', get(URL))
    link = next((u for u in links if "folder" in u.lower()), None)
    if not link:
        raise ValueError("geen folder-pdf op diegrenze.nl/folder")
    link = urllib.parse.quote(urllib.parse.urljoin(URL, link), safe=":/%?=&")
    with urllib.request.urlopen(urllib.request.Request(link, headers={"User-Agent": UA}), timeout=90) as r:
        pdf = r.read()
    found, dates = [], None
    with pdfplumber.open(io.BytesIO(pdf)) as doc:
        for page in doc.pages:
            lines = _lines(page)
            found += parse_page(lines)
            if not dates:
                try:
                    dates = period(" ".join(r["text"] for r in lines))
                except ValueError:
                    pass
            page.close()
    if not dates:
        raise ValueError("geen looptijd in de folder van Die Grenze")
    return [o for o in (to_offer(x, *dates) for x in found) if o]
