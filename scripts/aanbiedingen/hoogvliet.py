"""Hoogvliet: hoogvliet.nl/aanbiedingen is een Next.js-pagina; __NEXT_DATA__ bevat de
actieperiodes met per afdeling de producten, prijzen en geldigheid (UTC)."""
import datetime as dt
import json
import re

from .common import TZ, bedragen, classify, get, met_normaal, nice_deal, num, offer, per_stuk, unit_price
from .herken import bewijs

CHAINS = ["Hoogvliet"]
URL = "https://hoogvliet.nl/aanbiedingen"
SKIP = {"gsk", "nieuw"}  # gratis bezorging, nieuw product zonder korting


def _local_date(s: str) -> str:
    s = s.replace(" ", "T").replace("Z", "+00:00")
    s = re.sub(r"\.\d+", "", s)
    return dt.datetime.fromisoformat(s).astimezone(TZ).date().isoformat()


def fetch():
    html = get(URL)
    m = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', html, re.S)
    if not m:
        raise ValueError("geen __NEXT_DATA__ op hoogvliet.nl/aanbiedingen")
    periods = json.loads(m.group(1))["props"]["pageProps"].get("promotionPeriods") or []
    seen, out = set(), []
    for per in periods:
        for grp in per.get("groups") or []:
            dept = grp.get("name") or grp.get("title") or ""
            for it in grp.get("items") or []:
                meta = it.get("promotion_meta_data") or {}
                if (meta.get("actietype") or "").lower() in SKIP or it.get("is_promotion_online_only"):
                    continue
                if not meta.get("valid_from") or not meta.get("valid_to") or it.get("sku") in seen:
                    continue
                seen.add(it.get("sku"))
                label = (it.get("discount_label") or "").strip()
                bottom = num(it.get("discount_label_bottom"))
                was = num(meta.get("prijs")) or num((it.get("meta_original_price") or {}).get("value"))
                promo = num(meta.get("promotie_prijs"))
                size = ""
                if re.match(r"^per\b", label, re.I):
                    d, p = "Actieprijs", bottom or promo
                    size = label.lower()
                elif re.match(r"^\d+\s+voor$", label, re.I) and bottom:
                    lab = re.sub(r"\s+", " ", label).lower()
                    d = f"{lab} {bottom:.2f}".replace(".", ",")
                    was = per_stuk(d, was)
                    p = unit_price(d, was)
                else:
                    d = nice_deal(label) or "Actieprijs"
                    was = per_stuk(d, was)
                    p = unit_price(d, was, promo)
                sub = it.get("sub_title_attributes") or {}
                if sub.get("volume") and sub.get("unit") and sub.get("unit", "").lower() != "stuk":
                    size = f"{sub['volume']} {sub['unit'].lower()}"
                size = size or (meta.get("promotie_beschrijving") or "")
                if size.lower() == label.lower():
                    size = size.lower()
                name = it.get("display_name") or it.get("name") or ""
                reeks = [per_stuk(d, v) for v in bedragen(meta.get("prijs"))]
                wijn = any("wijn_codering" in (x.get("translation_key") or "") for x in it.get("product_flags") or [])
                out.append(met_normaal(offer("Hoogvliet", name, size, d, _local_date(meta["valid_from"]),
                                 _local_date(meta["valid_to"]), classify(name, dept), p, was), [(v, None) for v in reeks]))
                bewijs(out[-1], (it.get("thumbnail") or {}).get("url"), "groep wijn" if wijn else dept)
    return out
