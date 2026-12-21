import json, re, sys, urllib.request
sys.path.insert(0, "scripts")
from aanbiedingen.common import get, get_json, UA
def P(*a): print(*a, flush=True)
def final(u):
    with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": UA}), timeout=30) as r: return r.geturl()
def links(tag, base):
    sp = get_json(base + "spreads.json")
    for i, s in enumerate(sp):
        for p in s.get("pages") or []:
            t = p.get("text") or ""
            for m in re.finditer(r"[^\n]{0,60}(?:t/m|geldig|t\.m\.)[^\n]{0,60}", t, re.I):
                if i < 3: P(tag, "DATE", p.get("number"), m.group(0))
        key = "-".join(str(p["number"]) for p in s.get("pages") or [])
        for h in get_json(f"{base}page/{key}/hotspots_data.json?page=1"):
            if h.get("type") == "externalLink": P(tag, "L", key, "|", h.get("title"), "|", h.get("url"))
for tag, root in [("DA", "https://view.publitas.com/da-drogisterij"), ("PETS", "https://folder.petsplace.nl/"), ("WK", "https://folder.welkoop.nl/")]:
    try:
        b = final(root).rstrip("/") + "/"; P(tag, "BASE", b); links(tag, b)
    except Exception as e: P(tag, "ERR", repr(e))
try:
    sp = get_json(final("https://view.folders.nl/vomar/").rstrip("/") + "/spreads.json")
    for s in sp[:2]:
        for p in s["pages"]: P("VOMAR DATE", re.findall(r"[^\n]*geldig[^\n]*", p.get("text") or ""))
except Exception as e: P("VOMAR ERR", repr(e))
# DA promoties
try:
    t = get("https://www.da.nl/aanbiedingen")
    d = json.loads(re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', t, re.S).group(1))
    for a in d["props"]["pageProps"]["products"]["aggregations"]:
        P("DA AGG", a.get("attribute_code"), a.get("label"), [(o["label"], o["count"]) for o in a["options"]][:40])
except Exception as e: P("DA ERR", repr(e))
# Welkoop acties-dier
def wk(url):
    t = get(url)
    m = re.search(r'<script id="mobify-data"[^>]*>(.*?)</script>', t, re.S)
    d = json.loads(m.group(1))
    for q in d["__PRELOADED_STATE__"]["__reactQuery"]["queries"]:
        data = q.get("state", {}).get("data")
        if isinstance(data, dict) and "hits" in data: return data
try:
    data = wk("https://www.welkoop.nl/acties/acties-dier"); P("WK total", data.get("total"), data.get("limit"), [k for k in data if k != "hits"])
    P("WK hitkeys", list(data["hits"][0]))
    for h in data["hits"]:
        rp = h.get("representedProduct") or {}
        P("WK H", h.get("productName"), "|", h.get("price"), h.get("priceMax"), "|", [p.get("calloutMsg") for p in h.get("productPromotions") or []], "|", h.get("c_tieredPrices"), "|", h.get("c_promoLabels"), "|", (rp.get("c_primaryCategory") or {}).get("parentCategoryTree"), "|", {k: v for k, v in rp.items() if re.search("promo|date|actie|geldig", k, re.I)})
    data2 = wk("https://www.welkoop.nl/acties/acties-dier?offset=24"); P("WK p2", len(data2["hits"]), data2["hits"][0]["productName"])
except Exception as e: P("WK ERR", repr(e))
