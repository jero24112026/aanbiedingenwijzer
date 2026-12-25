"""Dirk en DekaMarkt (allebei Detailresult).

Dirk heeft een JSON-eindpunt /api/offers/default?date=JJJJ-MM-DD dat de acties
geeft die op die dag in de folder staan; we vragen de komende acht dagen op.
DekaMarkt zet dezelfde soort gegevens in de Nuxt-payload van /aanbiedingen en
/aanbiedingen/volgende-week. Is die tweede pagina nog leeg, dan lezen we de folder.
"""
import datetime as dt
import re
from urllib.parse import quote

from . import dekafolder
from .common import classify, get, get_json, nice_deal, nuxt_data, met_normaal, num, offer, per_stuk, today, unit_price
from .herken import bewijs

BEELDEN = "https://web-fileserver.{}.nl/"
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
    if re.fullmatch(r"kilo|alcoholvrij|magnumfles|topkwaliteit", low):
        return "Actieprijs", low if low == "kilo" else ""  # geen actie, maar iets over het product
    return nice_deal(s), ""  # STUNTPRIJS, EXTREEM GOEDKOOP, ...


def _price(d: str, was, now):
    """Actieprijs per stuk: de prijs van de winkel, tenzij de actie over meer stuks gaat."""
    if re.search(r"gratis|halve|\d\s*voor", d.lower()):
        return unit_price(d, was)
    if now and (not was or now < was + 0.004):
        return now
    return unit_price(d, was, now)


def _maat(f: str, arts, now) -> str:
    """'Los' of 'Per pak' zegt niet voor hoeveel de prijs geldt; de inhoud van het product zelf wel."""
    info = (arts[0].get("productInformation") or {}) if len(arts) == 1 else {}
    inhoud, prijs = info.get("packaging") or "", num(arts[0].get("offerPrice")) if arts else None
    if re.search(r"\d", f) or not re.search(r"\d", inhoud) or not prijs or not now:
        return f
    if abs(prijs - now) > 0.011:
        if not re.match(r"1 kg", inhoud) or abs(prijs / 2 - now) > 0.011:
            return f
        inhoud = "per 500 gram"
    return f"{inhoud}, {f[:1].lower() + f[1:] if not f.startswith('OP=OP') else f}" if f else inhoud


def _producten(prods) -> list[str]:
    """De groepen en namen van de producten in de actie, als bewijs voor wat het is."""
    info = [p.get("productInformation") or {} for p in prods]
    return [f"groep {g}" for g in sorted({i.get("webgroup") or "" for i in info} - {""})] + [i.get("headerText") for i in info]


def _dirk_offer(o):
    arts = o.get("products") or o.get("articles") or []
    info = (arts[0].get("productInformation") or {}) if arts else {}
    d, size = _deal(o.get("bannerText"))
    f = o.get("packagingDescription") or info.get("packaging") or size
    now = num(o.get("actionPrice"))
    van = re.search(r"\bVAN (\d+[.,]\d{2})", f or "")  # soms staat de normale prijs alleen in de tekst
    f = _maat(re.sub(r"\s*\bVAN \d+[.,]\d{2}", "", f or "").rstrip(". "), arts, now)
    was = num(o.get("minPrice")) or (num(arts[0].get("normalPrice")) if len(arts) == 1 else None)
    pu = _price(d, was, now)
    r = offer("Dirk", o.get("description") or info.get("headerText") or "", f, d,
                 o["disclaimerStartDate"][:10], o["disclaimerEndDate"][:10],
                 classify(o.get("description") or "", info.get("department") or ""), pu, was)
    bewijs(r, BEELDEN.format("dirk") + o["imageFilename"] if o.get("imageFilename") else "", *_producten(arts))
    if van:
        return met_normaal(r, [(num(van.group(1)), None)])
    return met_normaal(r, [(num(a.get("normalPrice")), num(a.get("offerPrice"))) for a in arts])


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
    out = _dekamarkt("https://www.dekamarkt.nl/aanbiedingen")
    try:  # volgende week is extra: gaat daar iets mis, dan blijven de acties van deze week gewoon staan
        straks = _dekamarkt("https://www.dekamarkt.nl/aanbiedingen/volgende-week") or dekafolder.volgende_week()
        out += [o for o in straks if o["a"] > today()]
    except Exception as e:
        print(f"  Dekamarkt volgende week overgeslagen: {e}")
    return out


def _dekamarkt(url):
    data = nuxt_data(get(url))["data"]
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
            los = [(num(p.get("normalPrice")), num(p.get("offerPrice"))) for p in prods]
            # normalPrice is meestal van het hele setje, maar soms al van één stuk (Viennetta).
            was = was if was in [n for n, _ in los] else per_stuk(d, was)
            pu = _price(d, was, now)
            if d == "Actieprijs":  # alleen producten waar deze actieprijs bij hoort; de rest gaat per kilo
                los = [(n, a) for n, a in los if a and now and abs(a - now) < 0.011]
                los = [(min(was, los[0][0]), None)] if was and len(los) == 1 else los + [(was, None)] * bool(was)
            out.append(met_normaal(offer("Dekamarkt", o.get("headerText") or "", f, d,
                             o["disclaimerStartDate"][:10], o["disclaimerEndDate"][:10],
                             classify(o.get("headerText") or "", info.get("department") or ""), pu, was), los))
            bewijs(out[-1], BEELDEN.format("dekamarkt") + "offers/" + quote(o["image"], safe="") if o.get("image") else "", *_producten(prods))
    return out
