import json, re, sys, html as H
sys.path.insert(0, "scripts")
from aanbiedingen.common import get
def P(*a): print(*a, flush=True)
def tree(o, depth=0, out=None, maxd=6):
    if out is None: out=[]
    if len(out)>90 or depth>maxd: return out
    if isinstance(o, dict):
        for k,v in list(o.items())[:30]:
            t=type(v).__name__ + (f"[{len(v)}]" if isinstance(v,(list,dict)) else "")
            out.append(f"{'  '*depth}{k}: {t}" + (f" = {str(v)[:70]!r}" if not isinstance(v,(list,dict)) else ""))
            tree(v, depth+1, out, maxd)
    elif isinstance(o, list) and o: tree(o[0], depth+1, out, maxd)
    return out
def find(o, keys, acc, path=""):
    if len(acc) >= 3: return
    if isinstance(o, dict):
        if all(any(re.search(k, kk, re.I) for kk in o) for k in keys): acc.append((path, o)); return
        for k, v in o.items(): find(v, keys, acc, path + "." + k)
    elif isinstance(o, list):
        for i, v in enumerate(o): find(v, keys, acc, f"{path}[{i}]")
for name, url in [("DA", "https://www.da.nl/aanbiedingen"), ("PETS", "https://www.petsplace.nl/acties"), ("WELKOOP", "https://www.welkoop.nl/acties")]:
    try: t = get(url)
    except Exception as e: P("#####", name, "ERR", e); continue
    P("\n#####", name, len(t))
    m = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', t, re.S)
    if m:
        d = json.loads(m.group(1)); acc = []; find(d, ["price|prijs", "name|title"], acc)
        P("NEXT", [a[0] for a in acc]); [P("NS", json.dumps(a[1], ensure_ascii=False)[:2000]) for a in acc[:2]]
    for ld in re.findall(r'<script type="application/ld\+json"[^>]*>(.*?)</script>', t, re.S)[:3]: P("LD", ld[:700].replace("\n", " "))
    for k in ["data-price", "price-amount", "product-item", "product-tile", "productTile", "\"price\"", "class=\"price", "promo", "actie"]:
        i = t.find(k); P("CTX", k, i, t[max(0, i-400):i+700].replace("\n", " ") if i > 0 else "")
    P("LINKS", sorted(set(re.findall(r'href="([^"]*(?:actie|aanbied|folder|promo)[^"]*)"', t)))[:30])
