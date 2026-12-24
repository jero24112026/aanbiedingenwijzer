"""Welke winkels staan uit? Staat in data/winkels.json, zie README ("Een winkel uitzetten").

Alles wat niet precies "aan" is, telt als uit: bij een tikfout liever een winkel te weinig dan te veel.
Een winkel die niet in het bestand staat, is aan. Is het bestand stuk, dan stopt het script met een fout.
"""
import json
from pathlib import Path

BESTAND = Path(__file__).resolve().parent.parent.parent / "data" / "winkels.json"


def lees_uit(pad: Path = BESTAND) -> set[str]:
    standen = json.loads(pad.read_text(encoding="utf-8"))
    return {naam.lower() for naam, stand in standen.items() if str(stand).strip().lower() != "aan"}


def staat_uit(winkel: str) -> bool:
    return winkel.lower() in lees_uit()
