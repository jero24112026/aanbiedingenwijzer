"""Jumbo: jumbo.com/aanbiedingen/nu is een Nuxt-pagina; de afdelingen ('Per gangpad')
bevatten alle promoties met start- en einddatum en de actietekst (tag)."""
import re

from .common import classify, get, nice_deal, nuxt_data, offer, unit_price

CHAINS = ["Jumbo"]
URL = "https://www.jumbo.com/aanbiedingen/nu"


def fetch():
    data = nuxt_data(get(URL))["data"]
    tab = data["nuTab"]["activeTab"]
    seen, out = set(), []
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
    return out
