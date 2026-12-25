"""Poiesz: de webwinkel (webwinkel.poiesz-supermarkten.nl/aanbiedingen) is een Nuxt-pagina
met de weekacties per afdeling. validUntil is exclusief (de dag na de laatste actiedag)."""
import datetime as dt
from concurrent.futures import ThreadPoolExecutor

from .common import classify, get, met_normaal, nice_deal, nuxt_data, num, offer, unit_price
from .herken import bewijs

CHAINS = ["Poiesz"]
URL = "https://webwinkel.poiesz-supermarkten.nl/aanbiedingen"


def _until(s: str) -> str:
    d = dt.datetime.fromisoformat(s[:19])
    if d.time() == dt.time(0, 0):
        d -= dt.timedelta(days=1)
    return d.date().isoformat()


def _producten(o):
    """De producten in de actie. Op de lijst staan ze bij de helft; anders op de pagina van de actie."""
    if o.get("overviewProducts") or not o.get("productIDs"):
        return o.get("overviewProducts") or []
    try:
        return nuxt_data(get(f'{URL}/{o["id"]}'))["data"][f'offer-{o["id"]}'].get("overviewProducts") or []
    except Exception as e:  # noqa: BLE001 - zonder deze prijzen blijft de actie gewoon staan
        print(f'  geen producten bij {o.get("commercialTextLine1")}: {e}')
        return []


def fetch():
    data = nuxt_data(get(URL))["data"]["offers"]["offers"]
    seen, out, paren = set(), [], []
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
            paren.append((out[-1], o))
    with ThreadPoolExecutor(4) as ex:
        for (actie, _), prods in zip(paren, ex.map(lambda t: _producten(t[1]), paren)):
            # Met een doorgestreepte prijs is 'price' de actieprijs, anders de normale prijs.
            bewijs(actie, prods[0].get("image") if prods else "", *[p.get("name") for p in prods])
            met_normaal(actie, [(num(p.get("strikeThroughPrice")) or num(p.get("price")), num(p.get("price"))) for p in prods])
    return out
