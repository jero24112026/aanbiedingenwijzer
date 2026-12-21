import json, sys, time, traceback
sys.path.insert(0, "scripts")
from aanbiedingen import da, petsplace, vomar, welkoop
from collections import Counter
for name, fn in [("Vomar", vomar.fetch), ("DA", da.fetch), ("Pets Place", petsplace.fetch), ("Welkoop", welkoop.fetch)]:
    t0 = time.time()
    try:
        out = fn()
        print(f"RES {name}: {len(out)} in {time.time()-t0:.0f}s", Counter(o['c'] for o in out), flush=True)
        for o in out: print("OF", json.dumps(o, ensure_ascii=False), flush=True)
    except Exception:
        print("RES", name, "FOUT"); traceback.print_exc()
