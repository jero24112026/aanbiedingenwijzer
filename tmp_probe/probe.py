import json, re, sys, html as H, urllib.request
sys.path.insert(0, "scripts")
from aanbiedingen.common import get, get_json, UA
def P(*a): print(*a, flush=True)
# DA
try:
    t = get("https://www.da.nl/aanbiedingen")
    d = json.loads(re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', t, re.S).group(1))
    pp = d["props"]["pageProps"]; P("DA keys", list(pp)[:40])
    pr = pp["products"]; P("DA prodkeys", [k for k in pr if k != "items"], {k: pr[k] for k in pr if k != "items" and not isinstance(pr[k], list)})
    it = pr["items"]; P("DA n", len(it)); P("DA itemkeys", list(it[0]))
    from collections import Counter
    P("DA combos", Counter((i.get("promotion_type"), i.get("label_qty"), i.get("label_price"), i.get("label_percent"), i.get("label_display")) for i in it).most_common(30))
    for i in it[:40]: P("DAI", i["name"], i["price_range"]["minimum_price"]["regular_price"]["value"], i["price_range"]["minimum_price"]["final_price"]["value"], i.get("promotion_type"), i.get("label_qty"), i.get("label_price"), i.get("label_percent"), i.get("label_display"), i.get("promotion_id"), [ (k, i[k]) for k in i if re.search("label|promo|special|date|categor", k) and k not in ("label_qty","label_price","label_percent","label_display","promotion_type","promotion_id")])
    s = json.dumps(d, ensure_ascii=False)
    for k in ["promotion_label", "promotionName", "geldig", "t/m", "halve", "gratis", "special_to_date", "aggregations"]:
        for m in list(re.finditer(re.escape(k), s))[:2]: P("DACTX", k, s[max(0, m.start()-250):m.start()+350])
    for u in ["https://www.da.nl/aanbiedingen/page/2", "https://www.da.nl/over-da/folder"]:
        tt = get(u); P("DAURL", u, len(tt), re.findall(r"(?:geldig|t/m|tot en met)[^<\"]{0,80}", tt)[:8])
except Exception as e: P("DA ERR", repr(e))
# Pets Place
try:
    t = get("https://www.petsplace.nl/acties")
    blocks = t.split('class="item product product-item')
    P("PETS blocks", len(blocks)-1)
    for b in blocks[1:6]: P("PB", re.sub(r"\s+", " ", re.sub(r"<style.*?</style>|<script.*?</script>", "", b, flags=re.S))[:2500])
    P("PETS geldig", re.findall(r"(?:geldig|t/m|tot en met|Actie)[^<\"]{0,100}", t)[:30])
    P("PETS toolbar", re.findall(r"toolbar-amount[^<]*<[^>]*>[^<]*", t)[:3], re.findall(r'href="([^"]*acties[^"]*p=\d+[^"]*)"', t)[:5])
except Exception as e: P("PETS ERR", repr(e))

for chain, base in [("VOMAR", "https://view.folders.nl/vomar/vomar-week-52-2026")]:
    try:
        sp = get_json(base + "/spreads.json"); P(chain, "spreads", len(sp))
        n = 0
        for s in sp[:6]:
            key = "-".join(str(p["number"]) for p in s.get("pages") or [])
            try:
                hs = get_json(f"{base}/page/{key}/hotspots_data.json?page=1")
            except Exception as e:
                P("HSERR", key, repr(e)); continue
            P("HS", key, len(hs))
            for h in hs[:6]: P("H", json.dumps(h, ensure_ascii=False)[:1200])
    except Exception as e: P(chain, "ERR", repr(e))
for u in ["https://view.folders.nl/vomar/", "https://view.folders.nl/da/", "https://view.folders.nl/pets-place/", "https://view.folders.nl/welkoop/"]:
    try:
        with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": UA}), timeout=30) as r: P("FURL", u, r.geturl(), r.status)
    except Exception as e: P("FURL ERR", u, repr(e))
