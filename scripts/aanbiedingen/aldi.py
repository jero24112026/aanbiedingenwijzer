"""Aldi: aldi.nl/aanbiedingen.html is een Next.js-pagina. In __NEXT_DATA__ staat onder
props.pageProps.apiData het antwoord van OFFER_GET met per product de actieprijs en de
geldigheid (promotionPrices: validFromLocalDate t/m validUntilLocalDate).

Aldi zet ook non-food in de aanbiedingen (lampen, kleding, pannen). Die horen niet in de app.
De meeste acties hebben als afdeling alleen 'offer', dus we filteren ook op de productnaam.
Het merk staat los van de naam (brandName): 'Chips' van LAY'S wordt 'Chips (Lay's)'.
"""
import json
import re

from .common import classify, eur, get, norm, num, offer
from .herken import bewijs

CHAINS = ["Aldi"]
PAGES = ["https://www.aldi.nl/aanbiedingen.html", "https://www.aldi.nl/aanbiedingen-volgende-week.html"]

# Afdelingen van Aldi (categoryIDs en hierarchicalCategories) die geen boodschappen zijn.
NONFOOD_DEPT = re.compile(r"kookgerei|\b(non ?food|wonen|tuin|klussen|gereedschap|kleding|mode|schoenen|speelgoed|"
                          r"elektronica|multimedia|sport|fiets|textiel|decoratie|verlichting|kantoor|hobby|camping)\b")
NONFOOD_NAME = re.compile(r"lamp|pan\b|pannen\b|mixer|airfryer|friteuse|apparaat|waterkoker|broodrooster|"
                          r"ontvochtiger|afvalemmer|borstel|accessoire|\bmes\b|schilmes|beautybox|leesbril|"
                          r"broek|boxershort|sokken|cardigan|vest\b|troyer|trui|jas\b|badmat|inlegzolen|"
                          r"handdoek|dekbed|kussen|speelgoed|kaars")

# Aanvullende woorden voor de categorie: Aldi-namen zijn kort ('Discreet', 'Servetten').
EXTRA = [
    ("drogist", re.compile(r"creme|serum|lipolie|eye pad|badbruis|discreet|tea tree|muntolie|lavendel")),
    ("huishouden", re.compile(r"servet|geurhanger|vlekverwijder|luchtverfris|afwasmiddel")),
]

NONFOOD_MERK = re.compile(r"^(ambiano|intenso|krontaler|novitesse|up2fashion)$")  # apparaten, beddengoed, kleding

# Huismerken van Aldi. Die zoekt niemand op naam, dus die zetten we niet achter het product.
HUISMERK = set("""activ energy|all seasons|aperini|asia green garden|barissimo|barrisimo|bio|biscotto|
biscotto of heerlijck banket|canisius|casalux|choceur|crofton|crumbel|cucina|currystar|daylicious|de afbakker|
delica dore|delifin|echte boter|finest bakery|frizzante|gieser wildeman|golden power|golden seafood|gourmet|guldenhof|
gut drei eichen|heerlijck banket|hofstee de drie eiken|holstensegen|home creation|jean baton|lacura|le gusto|
milsani|molenland|moser roth|multinorm|my vay|pepe|power force|premium dutch|ravini|ride+go|rio d oro|river|
schultenbrau|snack fan|snack fan of tasty snacks|snaqs|solo|sublimo|sun snacks|tandil|trader joe s|traders joe s|una|
westminster""".replace("\n", "").split("|"))


def _merk(it: dict) -> str:
    """Het A-merk van een product ("LAY'S" -> "Lay's"), of niets bij een huismerk. Aldi noemt het niet in de naam."""
    merk = (it.get("brandName") or "").strip()
    if norm(merk) in HUISMERK:
        return ""
    return " ".join(w if w in ("of", "&") else w.capitalize() for w in merk.replace(" OF ", " of ").split())


def _category(name: str, depts: str) -> str:
    k = norm(name)
    for c, rx in EXTRA:
        if rx.search(k):
            return c
    return classify(name, depts)


def _offers_data(html: str):
    m = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', html, re.S)
    if not m:
        raise ValueError("geen __NEXT_DATA__ op de pagina")
    api = json.loads(m.group(1))["props"]["pageProps"].get("apiData")
    if isinstance(api, str):
        api = json.loads(api)
    for entry in api or []:
        if isinstance(entry, list) and len(entry) == 2 and entry[0] == "OFFER_GET":
            res = entry[1].get("res") or {}
            if res.get("statusCode") and res["statusCode"] >= 400:
                return {}
            return res.get("algoliaDataMap") or {}
    raise ValueError("geen OFFER_GET in apiData")


def _depts(item) -> str:
    h = item.get("hierarchicalCategories") or {}
    parts = [*(item.get("categoryIDs") or []), item.get("mainCategoryID") or ""]
    for v in h.values():
        parts += v if isinstance(v, list) else [v]
    return norm(" ".join(str(p) for p in parts))


def _plaatje(it) -> str:
    beelden = it.get("assets") or []
    return next((x.get("url") for x in beelden if x.get("type") == "primary"), beelden[0].get("url") if beelden else "") or ""


def _deal(label: str, p: float):
    """Aldi-prijslabel -> (actietekst, prijs per stuk)."""
    t = re.sub(r"\s+", " ", label or "").strip().upper()
    m = re.fullmatch(r"(\d+) VOOR", t)
    if m:  # '2 VOOR' met priceValue 5 = 2 stuks voor 5,00
        n = int(m.group(1))
        return f"{n} voor {eur(p)}", p / n
    m = re.fullmatch(r"(TOT )?-(\d+)%", t)
    if m:
        return ("Tot " if m.group(1) else "") + f"{m.group(2)}% korting", p
    m = re.fullmatch(r"-(\d+) CENT", t)
    if m:
        return f"€{eur(int(m.group(1)) / 100)} korting", p
    if t == "VANAF":
        return f"Vanaf {eur(p)}", p
    return "Actieprijs", p  # OP=OP, NU VOOR of geen label


def fetch():
    seen, out = set(), []
    for i, url in enumerate(PAGES):
        try:
            items = _offers_data(get(url))
        except Exception:
            if i == 0:
                raise
            continue  # volgende week staat er niet altijd
        for pid, it in items.items():
            name = (it.get("name") or "").strip()
            depts = _depts(it)
            if NONFOOD_MERK.search(norm(it.get("brandName") or "")):
                continue
            if not name or NONFOOD_DEPT.search(depts) or NONFOOD_NAME.search(norm(name)):
                continue
            c = _category(name, depts)
            merk = _merk(it)
            if merk and norm(merk) not in norm(name):
                name = f"{name} ({merk})"
            for pr in it.get("promotionPrices") or [it.get("currentPrice") or {}]:
                a, b = pr.get("validFromLocalDate"), pr.get("validUntilLocalDate")
                p = num(pr.get("priceValue"))
                if not a or not b or not p or (pid, a) in seen:
                    continue
                seen.add((pid, a))
                d, pu = _deal((pr.get("priceTagLabels") or {}).get("promoText1"), p)
                was = num((pr.get("strikePrice") or {}).get("strikePriceValue"))
                if was and pu != p:
                    was = None  # bij '2 voor' is de doorgestreepte prijs ook voor 2 stuks
                maat = (it.get("salesUnit") or "").rstrip(".")
                los = re.match(r"per stuk (\d+[.,]\d{2})", (it.get("longDescription") or "").strip(), re.I)
                if pu != p and los:  # '6 voor 2,00' en los 0,39: het gaat om stuks, niet om pakken van tien
                    maat, was = "Per stuk", num(los.group(1))
                out.append(bewijs(offer("Aldi", name, maat, d, a, b, c, pu, was), _plaatje(it), it.get("brandName"),
                                  (it.get("shortDescription") or "")[:200]))
    return out
