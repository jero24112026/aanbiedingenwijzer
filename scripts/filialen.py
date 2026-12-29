#!/usr/bin/env python3
"""Haalt de echte filialen van de winkels in de app uit OpenStreetMap.

Schrijft data/filialen.json: per winkel een lijst [breedte, lengte, adres]; het adres ontbreekt als OpenStreetMap het niet kent. De app gebruikt die
in plaats van de schatting per woonplaats. Draait maandelijks via de GitHub Action
"Filialen bijwerken". Data: © OpenStreetMap-bijdragers, ODbL.
Gebruik:  python3 scripts/filialen.py [--dry-run]
"""
import datetime as dt
import json
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
UIT = ROOT / "data" / "filialen.json"
# Openbare Overpass-servers; als de eerste overbelast is (502, 504, 429) proberen we de volgende.
OVERPASS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
]
POGINGEN = 3

# Merknaam in OpenStreetMap (kleine letters) -> winkel in de app (zoals norm() in js/basis.js).
MERKEN = {
    "albert heijn": "albert heijn", "ah to go": "albert heijn",
    "jumbo": "jumbo", "lidl": "lidl", "aldi": "aldi", "plus": "plus",
    "dirk": "dirk", "dirk van den broek": "dirk", "vomar": "vomar", "hoogvliet": "hoogvliet",
    "dekamarkt": "dekamarkt", "poiesz": "poiesz", "nettorama": "nettorama", "kruidvat": "kruidvat", "etos": "etos",
    "da": "da", "trekpleister": "trekpleister", "action": "action",
    "pets place": "pets place", "welkoop": "welkoop",
}
# Winkels die in OpenStreetMap vaak geen merk hebben: zoeken op het begin van de naam.
NAMEN = {"die grenze": "die grenze"}
MIN_TOTAAL = 2000  # minder filialen terug: wantrouwen en de oude lijst houden


def norm(s: str) -> str:
    s = unicodedata.normalize("NFD", s.lower())
    return "".join(c for c in s if not unicodedata.combining(c)).strip()


def adres(tags: dict) -> str:
    """Straat en huisnummer van het filiaal, om filialen in dezelfde plaats uit elkaar te houden."""
    straat = " ".join(tags.get("addr:street", "").split())
    if not straat:
        return ""
    a = f"{straat} {tags.get('addr:housenumber', '').strip()}".strip()
    return f"AH to go, {a}" if norm(tags.get("brand", "")) == "ah to go" else a


def ophalen() -> list[dict]:
    merken = "|".join(sorted(MERKEN))
    namen = "|".join(sorted(NAMEN))
    query = f"""[out:json][timeout:300];
area["ISO3166-1"="NL"][admin_level=2]->.nl;
(
  nwr["shop"]["brand"~"^({merken})$",i](area.nl);
  nwr["shop"]["name"~"^({namen})",i](area.nl);
);
out center tags;"""
    data = urllib.parse.urlencode({"data": query}).encode()
    laatste = None
    for ronde in range(POGINGEN):
        for url in OVERPASS:
            req = urllib.request.Request(url, data=data, headers={"User-Agent": "aanbiedingenwijzer-filialen/1.0"})
            try:
                with urllib.request.urlopen(req, timeout=360) as r:
                    return json.load(r)["elements"]
            except (urllib.error.URLError, TimeoutError, ValueError) as e:
                laatste = e
                print(f"{url}: {e}", file=sys.stderr)
        time.sleep(30 * (ronde + 1))
    raise SystemExit(f"Overpass niet bereikbaar: {laatste}")


def main() -> int:
    winkels: dict[str, dict] = {}
    for el in ophalen():
        tags = el.get("tags", {})
        naam = norm(tags.get("name", ""))
        c = MERKEN.get(norm(tags.get("brand", ""))) or next((w for n, w in NAMEN.items() if naam.startswith(n)), None)
        la = el.get("lat") or el.get("center", {}).get("lat")
        lo = el.get("lon") or el.get("center", {}).get("lon")
        if c and la and lo:
            plek = (round(la, 4), round(lo, 4))
            per = winkels.setdefault(c, {})
            per[plek] = per.get(plek) or adres(tags)
    totaal = sum(len(v) for v in winkels.values())
    for c in sorted(winkels):
        print(f"{c:15} {len(winkels[c]):5}")
    print(f"Totaal: {totaal}")
    if totaal < MIN_TOTAAL:
        print(f"Minder dan {MIN_TOTAAL} filialen: oude lijst blijft staan.")
        return 1
    if "--dry-run" in sys.argv:
        return 0
    regels = [f"{json.dumps(c)}:{json.dumps([[*p, a] if a else list(p) for p, a in sorted(v.items())], ensure_ascii=False, separators=(',', ':'))}" for c, v in sorted(winkels.items())]
    UIT.write_text(
        f'{{"bijgewerkt":"{dt.date.today().isoformat()}","bron":"© OpenStreetMap-bijdragers, ODbL","winkels":{{\n'
        + ",\n".join(regels) + "\n}}\n",
        encoding="utf-8",
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
