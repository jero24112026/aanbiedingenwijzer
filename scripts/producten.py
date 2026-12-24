#!/usr/bin/env python3
"""Productnummers en prijzen voor "Online bestellen" (AH en Jumbo) -> data/producten.json.

- acties: bij elke actie één bestelbaar product. Alleen nieuwe acties worden opgezocht.
- woorden: bij elke gewone boodschap uit boodschappen.txt één product. Eens per week vernieuwd.

    python3 scripts/producten.py            # wat nodig is
    python3 scripts/producten.py --woorden  # ook de woorden vernieuwen
"""
import datetime as dt
import json
import re
import sys
import zlib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from aanbiedingen import ah, jumbo
from aanbiedingen.common import clean, norm, today
from aanbiedingen.schakelaar import staat_uit

ROOT = Path(__file__).resolve().parent.parent
UIT = ROOT / "data" / "producten.json"
WOORDEN = Path(__file__).with_name("boodschappen.txt")
HUISMERK = re.compile(r"^(ah|jumbo|de zaanse hoeve|1 de beste)\b")
MULTI = re.compile(r"\b(\d+ pack|\d+ x \d+|multipack|voordeel\w*|zonder doos)\b")
MAX_PRIJS = 25  # duurder is een doos of grootverpakking, geen gewone boodschap
MAAT = re.compile(r"\b\d+([.,]\d+)?\s*(x|g|gr|gram|kg|kilo|l|liter|ml|cl|stuks?|st|rollen|plakken|wasbeurten)?\b")


def lees_woorden():
    """-> [(woorden, zoektermen, verboden woorden, afdeling)]"""
    uit, afd = [], ""
    for regel in WOORDEN.read_text(encoding="utf-8").splitlines():
        regel = regel.strip()
        if regel.startswith("["):
            afd = regel.strip("[]")
        elif regel and not regel.startswith("#"):
            links, _, niet = regel.partition("!")
            namen, _, zoek = links.partition("=")
            namen = [norm(n) for n in namen.split(",")]
            uit.append((namen, [norm(z) for z in zoek.split("|")] if zoek.strip() else namen[:1], norm(niet).split(), afd))
    return uit


def _stam(w):
    return re.sub(r"(en|s)$", "", w) if len(w) > 4 else w


def _heeft(woord, tokens):
    """Het hele woord, in enkelvoud of meervoud."""
    return any(_stam(t) == _stam(woord) for t in tokens)


def _achteraan(woord, tokens):
    """Het eind van een samenstelling: 'eieren' in 'scharreleieren'."""
    return len(woord) > 3 and any(t.endswith(woord) for t in tokens)


def kies(termen, niet, afd, producten):
    """Het product bij de eerste zoekterm die iets oplevert."""
    return next((p for z in termen if (p := kies_een(z, niet, afd, producten))), None)


def kies_een(zoek, niet, afd, producten):
    """Het product dat het best bij de zoekterm past: weinig extra woorden, huismerk, geen multipak."""
    beste, woorden = None, zoek.split()
    for plek, p in enumerate(producten):
        naam = norm(p[1])
        tokens = naam.split()
        if not re.search(afd, norm(p[4])) or p[3] > MAX_PRIJS or any(_heeft(n, tokens) for n in niet):
            continue
        if not all(_heeft(w, tokens) for w in woorden[:-1]):
            continue
        heel = _heeft(woorden[-1], tokens)
        if not heel and not _achteraan(woorden[-1], tokens):
            continue
        extra = len(HUISMERK.sub("", MAAT.sub(" ", naam)).split()) - len(woorden)
        score = extra + (0 if heel else 0.5) - (1.5 if HUISMERK.match(naam) else 0)
        score += 3 if MULTI.search(f"{naam} {norm(p[2])}") else 0
        if beste is None or (score, plek) < beste[0]:
            beste = ((score, plek), p)
    return beste and beste[1]


def regel(p):
    return [p[0], clean(p[1]), clean(p[2]), round(p[3], 2)]


def sleutel(o):
    return f'{o["w"]}|{o["n"]}|{o["f"]}'.lower()


def woorden():
    lijst = lees_woorden()
    ah_prods = [[] for _ in lijst]
    if not staat_uit("Albert Heijn"):
        kop = ah._headers(ah._token())
        with ThreadPoolExecutor(4) as ex:
            ah_prods = list(ex.map(lambda r: [p for z in r[1] for p in ah.zoek(z, kop)], lijst))
    jumbo_prods = [] if staat_uit("Jumbo") else jumbo.assortiment()
    uit = {"albert heijn": {}, "jumbo": {}}
    for (namen, zoek, niet, afd), prods in zip(lijst, ah_prods):
        for winkel, pool in (("albert heijn", prods), ("jumbo", jumbo_prods)):
            p = kies(zoek, niet, afd, pool)
            for n in namen:
                if p:
                    uit[winkel][n] = regel(p)
    return uit


def acties(oud):
    """Producten bij de acties van nu. Wat al bekend is, wordt niet opnieuw opgehaald."""
    bron_ah, bron_jumbo = [], []
    if not staat_uit("Albert Heijn"):
        kop = ah._headers(ah._token())
        ah.fetch(bron_ah)
    if not staat_uit("Jumbo"):
        jumbo.fetch(bron_jumbo)
    werk = [(o, it, lambda x: ah.actieproduct(x, kop)) for o, it in bron_ah if o["w"] == "Albert Heijn"]
    werk += [(o, it, jumbo.actieproduct) for o, it in bron_jumbo]

    def een(t):
        o, it, haal = t
        k = sleutel(o)
        if k in oud:
            return k, oud[k]
        try:
            p = haal(it)
        except Exception as e:  # noqa: BLE001 - één actie zonder product houdt de rest niet tegen
            print(f"{k}: {e}", file=sys.stderr)
            return k, None
        return k, p and regel(p)

    with ThreadPoolExecutor(4) as ex:
        return {k: p for k, p in ex.map(een, werk) if p}


def main():
    oud = json.loads(UIT.read_text(encoding="utf-8")) if UIT.exists() else {}
    lijst = zlib.crc32((Path(__file__).parent / "boodschappen.txt").read_bytes())  # is boodschappen.txt gewijzigd, dan alles opnieuw kiezen
    nieuw = {"woorden_op": oud.get("woorden_op", ""), "woorden": oud.get("woorden", {}), "acties": acties(oud.get("acties", {}))}
    week_terug = (dt.date.fromisoformat(today()) - dt.timedelta(days=7)).isoformat()
    if "--woorden" in sys.argv or nieuw["woorden_op"] <= week_terug or oud.get("lijst") != lijst:
        vers = woorden()
        # Een winkel die ineens weinig oplevert, houdt zijn oude producten.
        for winkel, w in vers.items():
            if len(w) >= 0.6 * len(nieuw["woorden"].get(winkel, {})):
                nieuw["woorden"][winkel] = w
        nieuw["woorden_op"] = today()
    nieuw["woorden"] = {k: v for k, v in nieuw["woorden"].items() if not staat_uit(k)}
    # Eén product per regel: kleine verschillen in git.
    kort = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":"))  # noqa: E731
    blok = lambda d: "{\n" + ",\n".join(f"{kort(k)}:{kort(d[k])}" for k in sorted(d)) + "\n}"  # noqa: E731
    w = ",\n".join(f"{kort(k)}:{blok(v)}" for k, v in sorted(nieuw["woorden"].items()))
    UIT.write_text(f'{{"woorden_op":{kort(nieuw["woorden_op"])},"lijst":{lijst},\n"woorden":{{{w}}},\n"acties":{blok(nieuw["acties"])}}}\n', encoding="utf-8")
    print({k: len(v) for k, v in nieuw["woorden"].items()}, "acties:", len(nieuw["acties"]))


if __name__ == "__main__":
    main()
