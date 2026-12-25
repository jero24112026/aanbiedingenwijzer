"""Jumbo: jumbo.com/aanbiedingen/nu is een Nuxt-pagina; de afdelingen ('Per gangpad')
bevatten alle promoties met start- en einddatum en de actietekst (tag)."""
import re
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import quote

from .common import classify, get, met_normaal, nice_deal, nuxt_data, offer, unit_price, zelfde_maat
from .herken import bewijs

CHAINS = ["Jumbo"]
SITE = "https://www.jumbo.com"
URL = SITE + "/aanbiedingen/nu"


def fetch(bron=None):
    """De acties. Met een lijst als `bron` komt daar per actie (actie, promotie) in, voor scripts/producten.py."""
    data = nuxt_data(get(URL))["data"]
    tab = data["nuTab"]["activeTab"]
    seen, out, paren = set(), [], []
    for rt in tab.get("runtimes") or []:
        for sec in rt.get("sections") or []:
            groups = [(c.get("title") or "", c.get("promotions") or []) for c in sec.get("categories") or []]
            groups.append(("", sec.get("promotions") or []))
            for dept, promos in groups:
                for p in promos:
                    pid = str(p.get("id") or "")
                    if not pid.isdigit() or pid in seen:
                        continue
                    tags = [t.get("text") or "" for t in p.get("tags") or []]
                    if any("online" in t.lower() for t in tags):
                        continue  # alleen online te bestellen
                    try:
                        a = p["start"]["iso"][:10]
                        b = p["end"]["iso"][:10]
                    except (KeyError, TypeError):
                        continue
                    seen.add(pid)
                    d = nice_deal(tags[0]) if tags else "Actie"
                    if re.match(r"^\d+(,\d+)? per ", d):  # '1,19 per 100 gram'
                        pu = None
                    else:
                        pu = unit_price(d, None)
                    title = p.get("title") or ""
                    out.append(offer("Jumbo", title, p.get("subtitle") or "", d, a, b,
                                     classify(title, dept), pu))
                    bewijs(out[-1], p.get("image"), dept)
                    paren.append((out[-1], p))
    if bron is None:
        with ThreadPoolExecutor(5) as ex:
            list(ex.map(lambda t: _normaal(*t), paren))
    else:
        bron.extend(paren)
    return out


def groep(promo):
    """Alle producten van een promotie."""
    data = nuxt_data(get(SITE + quote(promo["url"])))["data"]
    return (data.get(f'promotion-products:{promo["id"]}') or {}).get("products") or []


def _normaal(o, promo):
    """De normale prijzen van alle producten in de actie. Bij 'per 100 gram' is er geen prijs per stuk."""
    if "per " in o["d"].lower():
        return
    try:
        prods = groep(promo)
    except Exception as e:  # noqa: BLE001 - zonder deze prijzen blijft de actie gewoon staan
        print(f"  geen producten bij {o['n']}: {e}")
        return
    bewijs(o, None, *[p.get("title") for p in prods])
    zelfde_maat(o, [p.get("subtitle") or "" for p in prods])
    prijzen = [p.get("price") or {} for p in prods]
    met_normaal(o, [((x.get("price") or 0) / 100, (x.get("promoPrice") or 0) / 100) for x in prijzen])


def _product(p):
    """Product van een pagina -> [id, naam, formaat, normale prijs, afdeling] of None als je het niet kunt bestellen."""
    prijs = (p.get("price") or {}).get("price")
    if not p.get("id") or not prijs or not (p.get("availability") or {}).get("isAvailable"):
        return None
    return [p["id"], p.get("title") or "", p.get("subtitle") or "", prijs / 100, p.get("category") or ""]


def assortiment(paginas=16):
    """De populairste producten per afdeling. Zoekpagina's mogen niet van robots.txt, afdelingen wel."""
    html = get(SITE + "/producten/")
    afd = [a for a in sorted(set(re.findall(r'href="(/producten/[a-z][^"?]*/)"', html))) if "," in a or "-en-" in a]

    def pagina(plek):
        a, offset = plek
        data = nuxt_data(get(f"{SITE}{a}?offSet={offset}"))
        return [r for p in (data["pinia"].get("productStore") or {}).get("products") or [] if (r := _product(p))]

    uit = {}
    with ThreadPoolExecutor(6) as ex:
        for prods in ex.map(pagina, [(a, 24 * i) for a in afd for i in range(paginas)]):
            for r in prods:
                uit.setdefault(r[0], r)
    return list(uit.values())


def actieproduct(promo):
    """Het eerste bestelbare product van een promotie."""
    return next((r for p in groep(promo) if (r := _product(p))), None)
