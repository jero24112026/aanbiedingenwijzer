import json, re, sys, urllib.request
sys.path.insert(0, "scripts")
from aanbiedingen.common import get, get_json, UA
def P(*a): print(*a, flush=True)
def final(u):
    with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": UA}), timeout=30) as r: return r.geturl()
def dump(tag, base, maxsp=60, full=True):
    sp = get_json(base.rstrip("/") + "/spreads.json"); P(tag, "BASE", base, "spreads", len(sp))
    from collections import Counter; types = Counter()
    for s in sp[:maxsp]:
        key = "-".join(str(p["number"]) for p in s.get("pages") or [])
        try: hs = get_json(f"{base.rstrip('/')}/page/{key}/hotspots_data.json?page=1")
        except Exception as e: P(tag, "HSERR", key, repr(e)); continue
        for h in hs:
            types[h.get("type")] += 1
            if h.get("type") == "product":
                for pr in h.get("products") or []:
                    if full: P(tag, "PR", key, "|", pr.get("title"), "|", pr.get("description"), "|", pr.get("price"), "|", pr.get("discountedPrice"), "|", pr.get("brand"), "|", {k: v for k, v in pr.items() if k not in ("photoUrls","photoSharingUrl","title","description","price","discountedPrice","brand","id","hotspotId")})
            elif types[h.get("type")] <= 3: P(tag, "OTHER", json.dumps(h, ensure_ascii=False)[:500])
    P(tag, "TYPES", dict(types))
try: dump("VOMAR", final("https://view.folders.nl/vomar/"))
except Exception as e: P("VOMAR ERR", repr(e))
for tag, page in [("DA", "https://www.da.nl/over-da/folder"), ("PETS", "https://www.petsplace.nl/folder"), ("WK", "https://www.welkoop.nl/onze-folder.html")]:
    try:
        t = get(page)
        links = sorted(set(re.findall(r'https?://[a-z0-9.\-]*(?:publitas|folder)[a-z0-9.\-]*\.[a-z]+/[^"\'\s<>\\]*', t)))
        P(tag, "LINKS", links[:20])
    except Exception as e: P(tag, "PAGE ERR", repr(e)); links = []
    cands = [l for l in links if "publitas" in l or "folder." in l]
    for c in ["https://folder.welkoop.nl/", "https://folder.petsplace.nl/", "https://folder.da.nl/"]:
        if tag.lower()[:2] in c.replace("welkoop", "wk").replace("petsplace", "pets"): cands.append(c)
    for c in cands[:4]:
        try:
            f = final(c); P(tag, "FINAL", c, "->", f)
            dump(tag, f, maxsp=40, full=True); break
        except Exception as e: P(tag, "CAND ERR", c, repr(e))
