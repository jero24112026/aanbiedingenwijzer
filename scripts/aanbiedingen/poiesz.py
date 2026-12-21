"""Poiesz: de webwinkel (webwinkel.poiesz-supermarkten.nl/aanbiedingen) is een Nuxt-pagina
met de weekacties per afdeling. validUntil is exclusief (de dag na de laatste actiedag)."""
import datetime as dt

from .common import classify, get, nice_deal, nuxt_data, num, offer, unit_price

CHAINS = ["Poiesz"]
URL = "https://webwinkel.poiesz-supermarkten.nl/aanbiedingen"


def _until(s: str) -> str:
    d = dt.datetime.fromisoformat(s[:19])
    if d.time() == dt.time(0, 0):
        d -= dt.timedelta(days=1)
    return d.date().isoformat()


def fetch():
    data = nuxt_data(get(URL))["data"]["offers"]["offers"]
    seen, out = set(), []
    for cat in data.get("categories") or []:
        dept = cat.get("name") or ""
        for o in cat.get("offers") or []:
            if o.get("id") in seen or not o.get("validFrom") or not o.get("validUntil"):
                continue
            seen.add(o.get("id"))
            l1, l2 = (o.get("offerTypeLine1") or "").strip(), (o.get("offerTypeLine2") or "").strip()
            lo, hi = num(o.get("newPriceLow")), num(o.get("newPriceHigh"))
            details = " ".join(x for x in (o.get("commercialTextDetailsLine1"), o.get("commercialTextDetailsLine2"),
                                           o.get("commercialTextDetailsLine3")) if x)
            size, p = details, None
            if l2.upper() == "VOOR" and lo:
                d = f"{l1} voor {lo:.2f}".replace(".", ",")
                p = unit_price(d, None)
            elif l2.upper() in ("KORTING", "GRATIS", "HALVE PRIJS"):
                d = nice_deal(f"{l1} {l2}")
                if "korting" in d and lo and lo == hi:
                    p = lo
            else:  # 'per ZAK', '500 GRAM', 'heel BROOD': actieprijs voor die eenheid
                d = "Actieprijs"
                p = lo if lo == hi else None
                if not size:
                    size = f"{l1} {l2}".lower()
            name = " ".join(x for x in (o.get("commercialTextLine1"), o.get("commercialTextLine2")) if x)
            out.append(offer("Poiesz", name, size, d, o["validFrom"][:10], _until(o["validUntil"]),
                             classify(name, dept), p))
    return out
