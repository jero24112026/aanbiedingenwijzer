"""Controleert de acties uit de folder van Vomar met de gewone prijzen op vomar.nl.

De folder en de webwinkel zijn twee losse bronnen. Staat het product van een actie op vomar.nl, dan moet de
doorgestreepte prijs uit de folder daarbij passen. Past hij nergens bij, dan hoort de prijs waarschijnlijk bij een
ander product en vervalt de actie. Kunnen we het niet nagaan (seizoensproduct, andere naam), dan blijft hij staan.
Gebeurt het bij te veel acties, dan leest vomar.py de folder verkeerd en stopt de ophaler: de oude acties blijven staan.
"""
import re
from concurrent.futures import ThreadPoolExecutor

from .common import get_json, norm

BRON = "https://www.vomar.nl/api"
STOP = set("of de het verse vers alle met en in van per hollandse vomar diepvries soorten stuk stuks pak mix".split())
EENHEID = {"g": ("g", 1), "gr": ("g", 1), "gram": ("g", 1), "kg": ("g", 1000), "kilo": ("g", 1000),
           "ml": ("ml", 1), "cl": ("ml", 10), "l": ("ml", 1000), "liter": ("ml", 1000)}
# Een grote verpakking is per gram goedkoper en een kleine duurder. Alleen wat hier ver buiten valt, is fout.
RUIM = (0.45, 1.7)
MAX_FOUT = 0.08  # deel van de acties die we kunnen nagaan; bij een goed gelezen folder was het 0


def _woorden(s):
    return [re.sub(r"(en|s|jes|je)$", "", t) if len(t) > 4 else t for t in norm(s).split() if t not in STOP and len(t) > 1]


def _maten(s):
    s = re.sub(r"(\d+)\s*-\s*(\d+)\s*(gram|ml|cl)\b", r"\1 \3 \2 \3", s)  # '100-150 gram'
    return [(EENHEID[e.lower()][0], float(a.replace(",", ".")) * EENHEID[e.lower()][1])
            for a, e in re.findall(r"(\d+(?:[.,]\d+)?)\s*(gram|gr|g|kilo|kg|ml|cl|liter|l)\b", s, re.I)]


class Winkel:
    """De producten van vomar.nl: [{description, brand, contents, unit, price}]."""

    def __init__(self, producten):
        self.p = [(float(q["price"]), next(iter(_maten(f"{q.get('contents')} {q.get('unit')}")), None)) for q in producten if q.get("price")]
        self.woord = {}
        for i, q in enumerate(q for q in producten if q.get("price")):
            for t in set(_woorden(f"{q.get('description')} {q.get('brand') or ''}")):
                self.woord.setdefault(t, set()).add(i)
        self.cache = {}

    def _met(self, w):
        if w not in self.cache:
            self.cache[w] = set().union(*(s for t, s in self.woord.items() if t == w or len(w) > 3 and t.startswith(w)))
        return self.cache[w]

    def oordeel(self, o):
        """True: de normale prijs klopt met vomar.nl. False: hij past nergens bij. None: niet na te gaan."""
        was = [o["o"]] if "o" in o else o.get("r")
        if not was:
            return None
        gevonden = set()
        for deel in re.split(r",| of | en ", o["n"]):  # 'Skittles of M&M's': elk product apart
            if w := _woorden(deel):
                gevonden |= set.intersection(*(self._met(x) for x in w))
        if any(was[0] - 0.006 <= self.p[i][0] <= was[-1] + 0.006 for i in gevonden):
            return True
        f = o.get("f", "")
        if re.search(r"\d+\s*-?\s*pack|krat|\d\s*x\s*\d|•", f, re.I):  # de inhoud van één flesje zegt niets over de prijs van de krat
            return None
        passend = [(p, maat[1], [g for e, g in _maten(f) if e == maat[0]]) for p, maat in (self.p[i] for i in gevonden) if maat and maat[1]]
        # Alleen verpakkingen van ongeveer dezelfde grootte: een blikje zegt niets over een literfles.
        passend = [(p * min(g) / m, p * max(g) / m) for p, m, g in passend if g and max(g) > 0.4 * m and min(g) < 2.5 * m]
        if not passend:
            return None
        return any(laag * RUIM[0] <= was[-1] and was[0] <= hoog * RUIM[1] for laag, hoog in passend)


def producten():
    groepen = [(a["departmentNumber"], g["mainGroupNumber"]) for a in get_json(f"{BRON}/departments")["departments"] for g in a.get("mainGroups") or []]
    with ThreadPoolExecutor(3) as ex:
        return [p for r in ex.map(lambda g: get_json(f"{BRON}/products?department={g[0]}&mainGroup={g[1]}"), groepen) for p in r.get("products", [])]


def controleer(acties, lijst):
    """Haalt acties weg waarvan de prijs niet bij het product op vomar.nl past."""
    winkel = Winkel(lijst)
    oordeel = [(o, winkel.oordeel(o)) for o in acties]
    goed, fout = sum(r is True for _, r in oordeel), [o for o, r in oordeel if r is False]
    print(f"  Vomar: {goed} acties kloppen met de prijzen op vomar.nl, {len(fout)} niet, {len(acties) - goed - len(fout)} niet na te gaan")
    for o in fout:
        print(f"    weggelaten: {o['n']} ({o.get('o') or o.get('r')} past niet bij vomar.nl)")
    if len(fout) > 3 and len(fout) > MAX_FOUT * (goed + len(fout)):
        raise ValueError(f"de folder is verkeerd gelezen? {len(fout)} van {goed + len(fout)} prijzen passen niet bij vomar.nl")
    return [o for o, r in oordeel if r is not False]
