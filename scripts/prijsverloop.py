#!/usr/bin/env python3
"""Bewaart per product de actieprijzen uit offers.json in data/prijzen.json.

De app laat daarmee zien of een actie goed is ("Laagste actieprijs sinds maart 2026").
Alleen winkelgegevens, geen gebruikersgegevens. Prijzen ouder dan 400 dagen gaan eruit.
Gebruik:  python3 scripts/prijsverloop.py
"""
import datetime as dt
import json
from pathlib import Path

from aanbiedingen.schakelaar import staat_uit

ROOT = Path(__file__).resolve().parent.parent
OFFERS = ROOT / "data" / "offers.json"
PRIJZEN = ROOT / "data" / "prijzen.json"
BEWAAR_DAGEN = 400


def sleutel(o: dict) -> str:
    # Moet gelijk zijn aan de sleutel in js/extra.js (prijsInfo).
    return f"{o['w']}|{o['n']}|{o.get('f', '')}".lower()


def main() -> None:
    offers = json.loads(OFFERS.read_text(encoding="utf-8"))["offers"]
    try:
        prijzen = json.loads(PRIJZEN.read_text(encoding="utf-8"))["prijzen"]
    except (OSError, ValueError, KeyError):
        prijzen = {}
    for o in offers:
        if not o.get("p"):
            continue
        reeks = prijzen.setdefault(sleutel(o), [])
        if not any(a == o["a"] for a, _ in reeks):
            reeks.append([o["a"], o["p"]])
    grens = (dt.date.today() - dt.timedelta(days=BEWAAR_DAGEN)).isoformat()
    prijzen = {k: sorted(v for v in r if v[0] >= grens) for k, r in prijzen.items()}
    prijzen = {k: r for k, r in sorted(prijzen.items()) if r and not staat_uit(k.split("|")[0])}
    regels = [f"{json.dumps(k, ensure_ascii=False)}:{json.dumps(r, separators=(',', ':'))}" for k, r in prijzen.items()]
    PRIJZEN.write_text('{"prijzen":{\n' + ",\n".join(regels) + "\n}}\n", encoding="utf-8")
    print(f"{len(prijzen)} producten in het prijsverloop.")


if __name__ == "__main__":
    main()
