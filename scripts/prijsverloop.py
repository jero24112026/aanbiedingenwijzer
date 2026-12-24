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
        oud = json.loads(PRIJZEN.read_text(encoding="utf-8"))
        # Versie 1 (tot 24 december 2026) bevatte bij sommige winkels de prijs van het setje als prijs per stuk.
        prijzen = oud["prijzen"] if oud.get("versie") == 2 else {}
    except (OSError, ValueError, KeyError):
        prijzen = {}
    for o in offers:
        # 'v': de prijs hoort alleen bij een voorbeeld, dus daar valt niets mee te vergelijken.
        reeks = [x for x in prijzen.get(sleutel(o), []) if x[0] != o["a"]]
        if o.get("p") and not o.get("v"):
            reeks.append([o["a"], o["p"]])
        prijzen[sleutel(o)] = reeks
    grens = (dt.date.today() - dt.timedelta(days=BEWAAR_DAGEN)).isoformat()
    prijzen = {k: sorted(v for v in r if v[0] >= grens) for k, r in prijzen.items()}
    prijzen = {k: r for k, r in sorted(prijzen.items()) if r and not staat_uit(k.split("|")[0])}
    regels = [f"{json.dumps(k, ensure_ascii=False)}:{json.dumps(r, separators=(',', ':'))}" for k, r in prijzen.items()]
    PRIJZEN.write_text('{"versie":2,"prijzen":{\n' + ",\n".join(regels) + "\n}}\n", encoding="utf-8")
    print(f"{len(prijzen)} producten in het prijsverloop.")


if __name__ == "__main__":
    main()
