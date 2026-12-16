"""Albert Heijn en Etos: de bonuspagina van ah.nl bevat alle acties met hun geldigheid.

ah.nl/bonus is een Next.js-pagina. In de server-payload (self.__next_f) staat een
lijst `bonusCategories` met per categorie de promoties, inclusief periodStart en
periodEnd. De categorie van het type ETOS bevat de Etos-folderacties.
"""
from .common import classify, get, json_at, next_flight, nice_deal, num, offer, unit_price

CHAINS = ["Albert Heijn", "Etos"]
URL = "https://www.ah.nl/bonus"
SKIP_TYPES = {"INCENTIVE", "AHONLINE", "GALL", "GALLCARD"}  # gratis bezorging, alleen online, Gall & Gall


def _deal(labels) -> str:
    for l in labels or []:
        top, mid, bot = (l.get("topText") or ""), (l.get("centerText") or ""), (l.get("bottomText") or "")
        if l.get("variant") == "HOLIDAY" or not (mid or bot):
            continue
        if top.lower() == "voor":
            return "Voor " + bot.replace(".", ",")
        if top.lower().startswith("per "):
            return f"{bot.replace('.', ',')} {top}"
        return nice_deal(" ".join(x for x in (top, mid, bot) if x))
    return "Actieprijs"


def _categories(html: str):
    raw = next_flight(html)
    k = raw.rfind('"bonusCategories":[')
    if k < 0:
        raise ValueError("geen bonusCategories gevonden op ah.nl/bonus")
    return json_at(raw, k + len('"bonusCategories":'))


def fetch():
    seen, out = set(), []
    for cat in _categories(get(URL)):
        ctype = cat.get("type")
        if ctype in SKIP_TYPES:
            continue
        chain = "Etos" if ctype == "ETOS" else "Albert Heijn"
        for p in cat.get("promotions") or []:
            if p.get("promotionType") in SKIP_TYPES or p["id"] in seen:
                continue
            a, b = p.get("periodStart"), p.get("periodEnd")
            if not a or not b or b >= "2099":
                continue
            seen.add(p["id"])
            title = p.get("title") or ""
            if "gratis bezorging" in title.lower():
                continue
            prod = p.get("product") or {}
            price = (prod.get("priceV2") or {})
            was = num(((price.get("was") or {}).get("amount")))
            now = num(((price.get("now") or {}).get("amount"))) or num(((p.get("price") or {}).get("now") or {}).get("amount"))
            d = _deal(p.get("promotionLabels"))
            if d == "Actieprijs" and price.get("discount", {}).get("description"):
                d = nice_deal(price["discount"]["description"])
            pu = unit_price(d, was, now if d in ("Actieprijs",) or d.startswith("Voor") else None)
            size = prod.get("salesUnitSize") or p.get("salesUnitSize") or ""
            default = "drogist" if chain == "Etos" else "boodschappen"
            c = classify(title, cat.get("title") or p.get("category") or "", default)
            out.append(offer(chain, title, size, d, a, b, c, pu, was))
    return out
