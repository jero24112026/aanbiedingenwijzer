import json, re, sys, time, urllib.request
sys.path.insert(0, "scripts")
from aanbiedingen.common import get, get_json, UA
def P(*a): print(*a, flush=True)
base = "https://view.publitas.com/da-drogisterij/da-folder-wk50-51-52-2026-wk52/"
sp = get_json(base + "spreads.json")
for s in sp[1:4]:
    for p in s["pages"]: P(f"=== DAPAGE {p['number']}\n" + (p.get("text") or "")[:1800])
for i in range(2):
    t0 = time.time()
    try:
        t = get("https://www.da.nl/aanbiedingen", timeout=60, tries=1); P("DA ok", len(t), round(time.time()-t0))
        d = json.loads(re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', t, re.S).group(1))
        for a in d["props"]["pageProps"]["products"]["aggregations"]:
            P("DA AGG", a.get("attribute_code"), a.get("label"), [(o["label"], o["count"]) for o in a["options"]][:40])
        break
    except Exception as e: P("DA ERR", repr(e), round(time.time()-t0))
for u in ["https://www.welkoop.nl/acties/acties-dier?limit=96", "https://www.welkoop.nl/acties/acties-dier?sz=96"]:
    try:
        t = get(u); m = re.search(r'"limit":(\d+),"effectiveSearchMode"[^\n]{0,50}', t); P("WKL", u, len(t), m and m.group(0), len(re.findall(r'"hitType":"product"', t)))
    except Exception as e: P("WKL ERR", u, repr(e))
t = get("https://www.welkoop.nl/acties")
for m in list(re.finditer(r"klantenpas|geel label|yellow", t, re.I))[:12]:
    s = re.sub(r"<[^>]+>", " ", t[max(0, m.start()-150):m.start()+200]); P("WKK", re.sub(r"\s+", " ", s))
