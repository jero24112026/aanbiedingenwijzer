"""PLUS: plus.nl is een OutSystems-app. De aanbiedingenpagina haalt zijn lijst op met
een POST naar een 'screenservice'. Die werkt zonder inloggen; PromotionPeriodId 1 is
de lopende week en 2 de volgende."""
import json
import re

from .common import classify, get, get_json, met_normaal, nice_deal, num, offer, per_stuk, unit_price
from .herken import bewijs

CHAINS = ["Plus"]
BASE = "https://www.plus.nl"
ENDPOINT = (BASE + "/screenservices/ECP_Composition_CW/Promotions/"
            "Promotion_LP_Content_TF_OptimizationECOP9566/DataActionGetPromotionList_Optimization")
API_VERSION = "bN+60jDM7pDC4My+lkJRIQ"  # staat in de JavaScript van plus.nl; bij een nieuwe versie geeft de server een melding
CSRF = "T6C+9iB49TLra4jEsMeSckDMNhQ="  # vaste token van OutSystems voor niet-ingelogde bezoekers


def _period(module_version: str, period_id: int):
    body = {
        "versionInfo": {"moduleVersion": module_version, "apiVersion": API_VERSION},
        "viewName": "MainFlow.Promotions",
        "screenData": {"variables": {"IsShowData": False, "StoreNumber": 0, "StoreChannel": "",
                                     "PromotionPeriodId": period_id}},
    }
    text = get(ENDPOINT, data=json.dumps(body).encode(), headers={
        "Content-Type": "application/json; charset=UTF-8",
        "Accept": "application/json",
        "X-CSRFToken": CSRF,
        "OutSystems-locale": "nl-NL",
        "Origin": BASE,
        "Referer": BASE + "/aanbiedingen",
    })
    try:
        res = json.loads(text)
    except ValueError:
        raise ValueError(f"plus.nl gaf geen JSON terug: {text[:200]!r}") from None
    if res.get("versionInfo", {}).get("hasApiVersionChanged"):
        print("  let op: plus.nl meldt een nieuwe API-versie; controleer API_VERSION in plus.py")
    return (res.get("data") or {}).get("PromotionOfferList", {}).get("List") or []


def _deal_and_price(o):
    label = (o.get("DisplayInfo_Label") or "").strip()
    new = num(o.get("NewPrice"))
    low = num(o.get("PriceOriginal_Lowest")) or num(o.get("PriceOriginal_Product"))
    if not label or re.match(r"^(\d+\s*(gram|kilo|kg|ml|liter|stuks?)\b|per )", label, re.I):
        return "Actieprijs", new, num(o.get("PriceOriginal_Product")) or low
    d = nice_deal(label)
    m = re.search(r"(\d+)\+(\d+)", d)
    if m:  # NewPrice en de normale prijs gelden voor het hele setje
        n = int(m.group(1)) + int(m.group(2))
        return d, (new / n if new else None), (low / n if low else None)
    m = re.match(r"(\d+) voor", d)
    if m:
        n = int(m.group(1))
        return d, unit_price(d, None), (low / n if low else None)
    if re.search(r"2e", d):
        was = low / 2 if low else None
        return d, unit_price(d, was), was
    return d, new, low


def fetch():
    mv = get_json(BASE + "/moduleservices/moduleversioninfo")["versionToken"]
    seen, out = set(), []
    for period in (1, 2):
        for block in _period(mv, period):
            cat = (block.get("Category") or {})
            dept = cat.get("CategoryLabel") or ""
            if "bezorging" in dept.lower():
                continue
            for o in (cat.get("Offers") or {}).get("List") or []:
                key = (o.get("PromotionID"), o.get("Offer_Id"))
                if o.get("IsFreeDeliveryOffer") or key in seen:
                    continue
                seen.add(key)
                name = " ".join(x for x in (o.get("Brand"), o.get("Name")) if x)
                size = o.get("Package") or o.get("Example") or o.get("Variant") or ""
                if size.lower().startswith(("op=op", "bijv")):
                    size = ""
                d, p, was = _deal_and_price(o)
                r = offer("Plus", name, size, d, o["StartDate"], o["EndDate"], classify(name, dept), p, was)
                laag, hoog = num(o.get("PriceOriginal_Lowest")), num(o.get("PriceOriginal_Highest"))
                vb = re.sub(r"^bijv\.?\s*", "", o.get("Example") or "", flags=re.I)
                if laag and hoog:
                    r = met_normaal(r, [(per_stuk(d, laag), None), (per_stuk(d, hoog), None)])
                elif laag and vb != (o.get("Example") or ""):
                    r["v"] = vb  # de prijs hoort bij dit ene voorbeeld, niet bij alles in de actie
                out.append(bewijs(r, o.get("ImageURL"), dept, o.get("Variant"), o.get("Example"), o.get("Explanation")))
    return out
