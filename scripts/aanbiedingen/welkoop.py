"""Welkoop: de actiepagina voor dieren, welkoop.nl/acties/acties-dier (Salesforce PWA).

De pagina heeft de zoekresultaten als JSON in <script id="mobify-data"> (__PRELOADED_STATE__): per product
naam, normale prijs (c_tieredPrices.listPrice), actieprijs (salePrice) en de actielabels (c_promoLabels).
24 per pagina, verder met ?offset=24.

Streng: alleen het rode label, dat voor iedereen geldt. Het gele label staat er soms naast met een lagere
prijs en is waarschijnlijk een klantenpasvoordeel; dat nemen we niet over.
De looptijd komt uit de folder op folder.welkoop.nl ('Geldig van maandag 21 december 2026 t/m zondag
3 januari 2027').
"""
import json
import re

from .common import folder_text, get, nice_deal, norm, num, offer, period, publitas, unit_price

URL = "https://www.welkoop.nl/acties/acties-dier"
FOLDER = "https://folder.welkoop.nl/"
MAX_PAGES = 25


def _page(offset: int) -> dict:
    t = get(URL + (f"?offset={offset}" if offset else ""))
    m = re.search(r'<script id="mobify-data"[^>]*>(.*?)</script>', t, re.S)
    if not m:
        raise ValueError("geen mobify-data op de Welkoop-pagina")
    for q in json.loads(m.group(1))["__PRELOADED_STATE__"]["__reactQuery"]["queries"]:
        data = (q.get("state") or {}).get("data")
        if isinstance(data, dict) and "hits" in data:
            return data
    raise ValueError("geen zoekresultaten op de Welkoop-pagina")


def _deal(label: str, was, sale):
    m = re.fullmatch(r"(\d+) stuks (\d+,\d\d)", label)
    if m:
        d = f"{m.group(1)} voor {m.group(2)}"
        return d, unit_price(d, was)
    if re.search(r"gratis", label):
        d = nice_deal(label)
        return d, unit_price(d, was)
    if re.search(r"korting|nu voor", label, re.I) and sale and was and sale < was:
        return nice_deal(label), sale
    return None, None


def fetch():
    _, spreads = publitas(FOLDER)
    looptijd = period(folder_text(spreads[:2])) or period(folder_text(spreads))
    if not looptijd:
        raise ValueError("geen looptijd gevonden in de Welkoop-folder")
    a, b = looptijd
    out, seen, offset = [], set(), 0
    for _ in range(MAX_PAGES):
        data = _page(offset)
        for h in data.get("hits") or []:
            red = ((h.get("c_promoLabels") or {}).get("redLabel") or "")
            if not red.startswith("red__"):
                continue
            prices = h.get("c_tieredPrices") or {}
            was, sale = num(prices.get("listPrice")), num(prices.get("salePrice"))
            d, p = _deal(red[5:].strip(), was, sale)
            parts = [x.strip() for x in (h.get("productName") or "").split(" - ") if x.strip()]
            if not d or not parts:
                continue
            naam, rest = parts[0], parts[1:]
            if rest and not re.search(r"\d", rest[0]) and rest[0].lower() not in naam.lower():
                naam = f"{naam} {rest.pop(0).lower()}"
            if (norm(naam), d) in seen:  # smaken en maten van hetzelfde product: één regel
                continue
            seen.add((norm(naam), d))
            out.append(offer("Welkoop", naam, ", ".join(rest[:1]), d, a, b, "dier", p, was))
        offset += data.get("limit") or 24
        if offset >= (data.get("total") or 0):
            break
    return out
