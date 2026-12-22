"""Aldi Frankrijk, voor de vakantiestand: aldi.fr/offres-et-bons-plans.html heeft hetzelfde
formaat als aldi.nl (zie aldi.py). We houden alleen boodschappen, drogist en huishouden over.
"""
import re
from string import capwords

from .aldi import _offers_data
from .common import eur, get, num, offer

URL = "https://www.aldi.fr/offres-et-bons-plans.html"

# Afdeling (eerste niveau) -> categorie van de app. Wat hier niet in staat, zoals kleding, valt af.
AFDELING = [
    (r"bières, vins|^boissons", "dranken"),
    (r"hygiène", "drogist"),
    (r"entretien", "huishouden"),
    (r"animalerie", "dier"),
    (r"viandes|épicerie|charcuterie|produits|pains", "boodschappen"),
]
VERS = re.compile(r"fruits-et-legumes|fruits-secs")  # deze hebben alleen een categoryID
NONFOOD_MERK = re.compile(r"ambiano|crofton|novitesse|home creation|bbq", re.I)


def _categorie(it):
    lvl0 = ((it.get("hierarchicalCategories") or {}).get("lvl0") or [""])[0].lower()
    for rx, c in AFDELING:
        if re.search(rx, lvl0):
            return c
    if any(VERS.search(str(x)) for x in it.get("categoryIDs") or []):
        return "boodschappen"
    return None


def _actie(label, p, was):
    """Frans prijslabel -> (Nederlandse actietekst, prijs per stuk, normale prijs)."""
    t = re.sub(r"\s+", " ", label or "").strip().upper()
    if m := re.fullmatch(r"-(\d+)% SUR LE 2ÈME", t):  # de prijs op het label is die van het tweede stuk
        return f"{m[1]}% korting op de 2e", (was + p) / 2 if was else None, was
    if m := re.fullmatch(r"(\d+) ?\+ ?(\d+) OFFERT\w*\.?", t):
        return f"{m[1]}+{m[2]} gratis", p, was
    if m := re.fullmatch(r"-(\d+)%", t):
        return f"{m[1]}% korting", p, was
    if m := re.fullmatch(r"-(\d+(?:[.,]\d+)?) ?€", t):
        return f"€{eur(num(m[1]))} korting", p, was
    return "Groot pak" if t == "XXL" else "Folderprijs", p, was


def fetch():
    out = []
    for it in _offers_data(get(URL, headers={"User-Agent": "aanbiedingenwijzer/1.0"})).values():
        naam, merk = (it.get("name") or "").strip(" ="), re.sub(r"\s*®", "", it.get("brandName") or "").strip()
        c = _categorie(it)
        if not naam or not c or NONFOOD_MERK.search(merk):
            continue
        if merk:
            naam += f" ({capwords(merk.lower())})"
        naam = naam[0].upper() + (naam[1:].lower() if not merk else naam[1:naam.rindex("(")].lower() + naam[naam.rindex("("):])
        for pr in it.get("promotionPrices") or []:
            a, b, p = pr.get("validFromLocalDate"), pr.get("validUntilLocalDate"), num(pr.get("priceValue"))
            if not (a and b and p):
                continue
            was = num((pr.get("strikePrice") or {}).get("strikePriceValue"))
            d, p, was = _actie((pr.get("priceTagLabels") or {}).get("promoText1"), p, was)
            out.append(offer("Aldi", naam, (it.get("salesUnit") or "").rstrip(".").lower(), d, a, b, c, p, was))
    return out
