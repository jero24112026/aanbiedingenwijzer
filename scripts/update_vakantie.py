#!/usr/bin/env python3
"""Haalt de acties van buitenlandse winkels op voor de vakantiestand.

Per land één bestand, data/acties-<land>.json, in hetzelfde formaat als data/offers.json.
Mislukt een winkel of komt er weinig terug, dan blijven de oude acties staan tot ze verlopen;
scripts/winkelcheck.py meldt het als er niets meer over is.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from aanbiedingen import aldi_fr  # noqa: E402
from aanbiedingen.common import today  # noqa: E402
from aanbiedingen.schakelaar import staat_uit  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
LANDNAAM = {"fr": "Frankrijk"}  # zo staan ze in data/winkels.json: "Aldi Frankrijk"
LANDEN = {"fr": {"Aldi": aldi_fr.fetch}}  # land -> winkel -> ophaler
MIN_ACTIES = 5


def bestand(land: str) -> Path:
    return ROOT / "data" / f"acties-{land}.json"


def main() -> None:
    from update_offers import valid

    for land, winkels in LANDEN.items():
        pad, dag = bestand(land), today()
        oud = json.loads(pad.read_text(encoding="utf-8"))["offers"] if pad.exists() else []
        nieuw = []
        for winkel, fetch in winkels.items():
            if staat_uit(f"{winkel} {LANDNAAM[land]}"):
                print(f"{land} {winkel}: uitgezet")
                continue
            try:
                got = [o for o in fetch() if valid(o) and o["b"] >= dag]
            except Exception as e:  # noqa: BLE001
                print(f"{land} {winkel}: mislukt: {e}")
                got = []
            if len(got) < MIN_ACTIES:
                got = [o for o in oud if o["w"] == winkel and o["b"] >= dag]
                print(f"{land} {winkel}: oude acties blijven staan ({len(got)})")
            else:
                print(f"{land} {winkel}: {len(got)} acties")
            nieuw += got
        uniek = {(o["w"], o["n"], o["f"], o["a"], o.get("p")): o for o in nieuw}
        regels = sorted(uniek.values(), key=lambda o: (o["w"], o["n"], o["f"], o["a"], o.get("p") or 0))
        if regels != oud:
            tekst = ",\n".join(json.dumps(o, ensure_ascii=False, separators=(",", ":")) for o in regels)
            pad.write_text(f'{{"updated":"{dag}","offers":[\n{tekst}\n]}}\n', encoding="utf-8")


if __name__ == "__main__":
    main()
