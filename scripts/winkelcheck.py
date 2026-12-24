#!/usr/bin/env python3
"""Meldt winkels waarvoor het ophalen niets meer oplevert.

Een winkel met een ophaler in scripts/update_offers.py die vandaag en de komende week
geen enkele geldige actie heeft, is waarschijnlijk stuk (website veranderd).
Schrijft de namen naar stdout, één per regel; leeg = alles in orde.
De GitHub Action "Na het bijwerken" maakt er dan een issue van.
"""
import datetime as dt
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

from update_offers import FETCHERS  # noqa: E402
from update_vakantie import LANDEN, LANDNAAM, bestand  # noqa: E402
from aanbiedingen.schakelaar import staat_uit  # noqa: E402


def main() -> None:
    offers = json.loads((ROOT / "data" / "offers.json").read_text(encoding="utf-8"))["offers"]
    vandaag = dt.date.today().isoformat()
    actief = {o["w"] for o in offers if o.get("b", "") >= vandaag}
    for _, winkels, _ in FETCHERS:
        for w in winkels:
            if w not in actief and not staat_uit(w):
                print(w)
    for land, winkels in LANDEN.items():
        pad = bestand(land)
        acties = json.loads(pad.read_text(encoding="utf-8"))["offers"] if pad.exists() else []
        for w in winkels:
            if not staat_uit(f"{w} {LANDNAAM[land]}") and not any(o["w"] == w and o["b"] >= vandaag for o in acties):
                print(f"{w} ({land})")


if __name__ == "__main__":
    main()
