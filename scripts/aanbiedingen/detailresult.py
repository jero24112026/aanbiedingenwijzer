"""Dirk en DekaMarkt (allebei Detailresult).

Dirk heeft een JSON-eindpunt /api/offers/default?date=JJJJ-MM-DD dat de acties
geeft die op die dag in de folder staan; we vragen de komende acht dagen op.
DekaMarkt zet dezelfde soort gegevens in de Nuxt-payload van /aanbiedingen.
"""
import datetime as dt
import re

from .common import classify, get, get_json, nice_deal, nuxt_data, num, offer, per_stuk, today, unit_price

SIZE_BANNER = re.compile(r"^(per |\d|xl|xxl|heel|half|\d+-pack)", re.I)


def _deal(sign: str) -> tuple[str, str]:
    """Geeft (actietekst, maat) terug uit de tekst op het prijsvignet."""
    s = (sign or "").strip()
    if not s:
        return "Actieprijs", ""
    low = s.lower()
    if re.search(r"gratis|korting|halve|voor\s+\d", low):
        return nice_deal(s), ""
    m = re.match(r"^(.*?)\s+(\d+[.,]\d{2})$", s)  # '1 kilo 3,49' of 'per zak 2,49'
    if m:
        return "Actieprijs", m.group(1).lower()
    if SIZE_BANNER.match(s):
        return "Actieprijs", s.lower()
    return nice_deal(s), ""  # STUNTPRIJS, EXTREEM GOEDKOOP, ...


def _price(d: str, was, now):
    """Actieprijs per stuk: de prijs van de winkel, tenzij de actie over meer stuks gaat."""
    if re.search(r"gratis|halve|\d\s*voor", d.lower()):
        return unit_price(d, was)
    if now and (not was or now < was + 0.004):
        return now
    return unit_price(d, was, now)


def _dirk_offer(o):
    arts = o.get("products") or o.get("articles") or []
    info = (arts[0].get("productInformation") or {}) if arts else {}
    d, size = _deal(o.get("bannerText"))
    f = o.get("packagingDescription") or info.get("packaging") or size
    f = (f or "").rstrip(".")
    now = num(o.get("actionPrice"))
    was = num(o.get("minPrice")) or (num(arts[0].get("normalPrice")) if len(arts) == 1 else None)
    pu = _price(d, was, now)
    return offer("Dirk", o.get("description") or info.get("headerText") or "", f, d,
                 o["disclaimerStartDate"][:10], o["disclaimerEndDate"][:10],
                 classify(o.get("description") or "", info.get("department") or ""), pu, was)


def fetch_dirk():
    start = dt.date.fromisoformat(today())
    seen, out = set(), []
    for i in range(8):
        day = (start + dt.timedelta(days=i)).isoformat()
        for group in get_json(f"https://www.dirk.nl/api/offers/default?date={day}",
                              headers={"Accept": "application/json"}):
            for o in group.get("offers") or []:
                if o.get("offerId") in seen or not o.get("disclaimerEndDate"):
                    continue
                seen.add(o.get("offerId"))
                out.append(_dirk_offer(o))
    return out


def fetch_dekamarkt():
    data = nuxt_data(get("https://www.dekamarkt.nl/aanbiedingen"))["data"]
    key = next(k for k in data if k.startswith("offers-overview"))
    seen, out = set(), []
    for dept in data[key]:
        for o in dept:
            if o.get("offerId") in seen:
                continue
            seen.add(o.get("offerId"))
            prods = o.get("products") or []
            info = (prods[0].get("productInformation") or {}) if prods else {}
            d, size = _deal(o.get("textPriceSign"))
            sub = re.sub(r"\s*Van €.*$", "", o.get("subText") or "").strip().rstrip(".")
            f = sub or o.get("packaging") or size
            was, now = num(o.get("normalPrice")), num(o.get("offerPrice"))
            # normalPrice is meestal van het hele setje; de prijs van één artikel gaat voor als die erbij staat.
            los = [v for v in (num(p.get("normalPrice")) for p in prods) if v]
            was = min(los) if los and was and was > min(los) and per_stuk(d, was) != was else per_stuk(d, was)
            pu = _price(d, was, now)
            out.append(offer("Dekamarkt", o.get("headerText") or "", f, d,
                             o["disclaimerStartDate"][:10], o["disclaimerEndDate"][:10],
                             classify(o.get("headerText") or "", info.get("department") or ""), pu, was))
    return out
