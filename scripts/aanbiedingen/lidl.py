"""Lidl: lidl.nl/c/aanbiedingen toont de lopende acties als tegels. Elke tegel heeft een
attribuut data-grid-data met JSON: titel, verpakking en per regio de prijs, met begin- en
einddatum. Een prijs die tot 2200 loopt is de gewone prijs; een actie heeft een echte einddatum.
Acties die alleen met Lidl Plus gelden, krijgen 'Met Lidl Plus' in de actietekst.

De pagina zet de eerste 30 tegels in de HTML; de rest laadt de browser later. De folder zelf
(endpoints.leaflets.schwarz) heeft de prijzen alleen in afbeeldingen, dus die gebruiken we niet.
"""
import datetime as dt
import html
import json
import re

from .common import TZ, classify, get, offer

CHAINS = ["Lidl"]
URL = "https://www.lidl.nl/c/aanbiedingen/a10008785"


def _day(iso: str | None) -> str | None:
    if not iso or iso[:4] >= "2100":
        return None
    t = dt.datetime.fromisoformat(iso.replace("Z", "+00:00"))
    return t.astimezone(TZ).date().isoformat()


def _deal(disc: dict | None, lidl_plus: bool) -> str:
    text = ((disc or {}).get("discountText") or "").strip()
    m = re.fullmatch(r"-?(\d+)\s*%", text)
    d = f"{m.group(1)}% korting" if m else "Actieprijs"
    return f"Met Lidl Plus: {d.lower()}" if lidl_plus else d


def fetch():
    page = get(URL)
    out, seen = [], set()
    for raw in re.findall(r'data-grid-data="([^"]+)"', page):
        tile = json.loads(html.unescape(raw))
        name = (tile.get("fullTitle") or tile.get("title") or "").strip()
        prices = tile.get("regionsPrices") or {}
        region = prices.get("1") or next(iter(prices.values()), {}) if prices else {}
        if not name or not region:
            continue
        cur = region.get("currentPrice") or {}
        lp = (region.get("currentLidlPlusPrice") or {}).get("price") or {}
        size = ((cur.get("packaging") or {}).get("text") or "").replace("Stk.", "stuks")
        if not size:  # soms staat de maat op de plek van de korting: 'Per 100 g', '8 rollen'
            los = ((cur.get("discount") or {}).get("discountText") or "").strip()
            size = los if re.search(r"\d", los) and "%" not in los else ""
        c = classify(name, tile.get("category") or "")
        for src, plus in ((cur, False), (lp, True)):
            a, b, p = _day(src.get("startDate")), _day(src.get("endDate")), src.get("price")
            if not (a and b and p) or (name, a, plus) in seen:
                continue
            seen.add((name, a, plus))
            disc = src.get("discount") or {}
            was = disc.get("deletedPrice") or (cur.get("price") if plus else None)
            pct, oud = re.search(r"(\d+)\s*%", disc.get("discountText") or ""), src.get("oldPrice")
            if pct and oud and abs(oud * (1 - int(pct.group(1)) / 100) - p) < 0.02:
                was = oud  # Lidl rekent de korting over de laagste prijs van de laatste 30 dagen
            out.append(offer("Lidl", name, size, _deal(disc, plus), a, b, c, p, was))
    return out
