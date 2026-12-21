"""Albert Heijn en Etos: de bonuspagina uit de API van de Appie-app (api.ah.nl).

ah.nl zelf weigert de servers van GitHub, de app-API niet. Werkwijze, zoals de app:
1. een anoniem token ophalen (geen account, geen gegevens van gebruikers);
2. de metadata van de bonuspagina: per bonusperiode de lijst met secties;
3. per sectie de bonusgroepen en producten, met begin- en einddatum en prijzen.
Etos-acties staan in dezelfde API, als sectie van het type ETOS.
"""
import json

from .common import classify, get, get_json, nice_deal, num, offer, unit_price

CHAINS = ["Albert Heijn", "Etos"]
API = "https://api.ah.nl"
UA = "Appie/9.28 (iPhone17,3; iPhone; CPU OS 26_1 like Mac OS X)"
TYPES = {"NATIONAL": "Albert Heijn", "ETOS": "Etos"}  # niet: online, Gall & Gall, spotlight (dubbel)
NO_DEAL = {"FESTIVE_FAVOURITE"}  # 'Feestfavoriet' is een aanbeveling, geen korting
NONFOOD = ("koken, tafelen, vrije tijd",)  # pannen, servies, speelgoed: niet in de app


def _headers(token=None):
    h = {"User-Agent": UA, "x-client-name": "appie-ios", "x-client-version": "9.28",
         "x-application": "AHWEBSHOP", "Accept": "application/json", "Content-Type": "application/json"}
    if token:
        h["Authorization"] = "Bearer " + token
    return h


def _token() -> str:
    body = json.dumps({"clientId": "appie-ios"}).encode()
    return json.loads(get(API + "/mobile-auth/v1/auth/token/anonymous", data=body, headers=_headers()))["access_token"]


def _deal(text: str) -> str:
    d = nice_deal(text)
    return "Actieprijs" if not d or d.lower() == "bonus" else d


def _item(chain, it, section_cat):
    """Eén bonusgroep of één product -> (sleutel, offer) of None."""
    g, p = it.get("bonusGroup"), it.get("product")
    src = g or p
    if not src or (src.get("bonusType") or src.get("discountType")) in NO_DEAL:
        return None
    a, b = src.get("bonusStartDate"), src.get("bonusEndDate")
    if not a or not b or b >= "2099":
        return None
    if g:
        name = g.get("segmentDescription") or ""
        d = _deal(g.get("discountDescription"))
        was, now = num(g.get("exampleFromPrice")), num(g.get("exampleForPrice"))
        size = g.get("salesUnitSize") or ""
        key = g.get("id")
    else:
        name = p.get("title") or ""
        d = _deal(p.get("bonusMechanism"))
        was, now = num(p.get("priceBeforeBonus")), num(p.get("currentPrice"))
        size = p.get("salesUnitSize") or ""
        key = f'{p.get("bonusSegmentId")}:{p.get("webshopId")}'
    if size.lower().startswith("bijv."):
        size = ""
    dept = (src.get("mainCategory") or src.get("category") or section_cat).lower()
    if dept in NONFOOD or name.lower().startswith("online only"):
        return None
    pu = unit_price(d, was, now)
    if d == "Actieprijs" and not pu:
        return None  # geen korting en geen prijs: niets om te vergelijken
    dept = dept.replace("verse sappen", "")  # 'Fruit, verse sappen' is fruit, geen drank
    c = classify(name, dept, "drogist" if chain == "Etos" else "boodschappen")
    return key, offer(chain, name, size, d, a[:10], b[:10], c, pu, was)


def fetch():
    token = _token()
    meta = get_json(API + "/mobile-services/bonuspage/v3/metadata", headers=_headers(token))
    seen, out = set(), []
    for period in meta.get("periods") or []:
        for tab in period.get("tabs") or []:
            for m in tab.get("urlMetadataList") or []:
                chain = TYPES.get(m.get("bonusType"))
                if not chain or not m.get("url"):
                    continue
                sec = get_json(f'{API}/mobile-services/{m["url"]}', headers=_headers(token))
                for it in sec.get("bonusGroupOrProducts") or []:
                    r = _item(chain, it, m.get("description") or "")
                    if r and (chain, r[0]) not in seen:
                        seen.add((chain, r[0]))
                        out.append(r[1])
    return out
