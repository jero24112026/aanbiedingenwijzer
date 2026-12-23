"""Keurt elke actie voordat hij in de app komt. Een prijs die niet bij de actietekst past, gaat eruit:
liever 'prijs verschilt per product' dan een verkeerde prijs. De actie zelf blijft staan."""
import re

from .common import unit_price

MAX_PRIJS = 300        # duurder is geen boodschap maar een leesfout
MAX_KORTING = 0.8      # meer korting dan dit zonder dat de winkel het zelf zo noemt: niet geloven
SPELING = 0.035        # winkels ronden het percentage af


def _procent(d: str):
    """De korting per stuk die in de actietekst staat, of None."""
    d = d.lower()
    if re.search(r"\btot\b.*%", d):
        return None
    if m := re.search(r"(\d+)\+(\d+)", d):
        return int(m[2]) / (int(m[1]) + int(m[2]))
    if re.search(r"2e\s*gratis", d):
        return 0.5
    if re.search(r"2e\s*halve", d):
        return 0.25
    if m := re.search(r"2e\s*(\d+)\s*%", d):
        return int(m[1]) / 200
    if m := re.search(r"(\d+)\s*%", d):
        return int(m[1]) / 100
    return None


def _wis(o: dict, *velden) -> None:
    for v in velden:
        o.pop(v, None)


def keur(o: dict) -> list[str]:
    """Haalt onmogelijke prijzen uit de actie en geeft terug wat er mis was."""
    mis, d = [], o.get("d", "")
    for v in ("p", "o"):
        if v in o and not (isinstance(o[v], (int, float)) and 0 < o[v] <= MAX_PRIJS):
            mis.append(f"{v} is {o[v]!r}")
            _wis(o, v)
    r = o.get("r")
    if r is not None and not (isinstance(r, list) and len(r) == 2 and 0 < r[0] < r[1] <= MAX_PRIJS):
        mis.append(f"r is {r!r}")
        _wis(o, "r")
    if re.search(r"\bper (\d+ )?(gram|g)\b|\d (gram|kilo) voor", d.lower()) and ("p" in o or "o" in o):
        mis.append("prijs per gewicht staat als prijs per stuk")
        _wis(o, "p", "o", "r")
    # De prijs die letterlijk in de actietekst staat, wint altijd.
    tekst = unit_price(re.sub(r"\(.*?\)", "", d), None)
    if tekst and "p" in o and abs(tekst - o["p"]) > 0.011:
        mis.append(f"'{d}' maar p={o['p']}")
        o["p"] = round(tekst, 3)
    p, was, pct = o.get("p"), o.get("o"), _procent(d)
    if p and was and was <= p + 0.004:
        mis.append(f"normale prijs {was} is niet hoger dan de actieprijs {p}")
        _wis(o, "o")
    elif p and was:
        korting = 1 - p / was
        if pct is not None and abs(korting - pct) > SPELING and abs(was * (1 - pct) - p) > 0.03:
            mis.append(f"'{d}' maar {was} naar {p} is {korting:.0%}")
            _wis(o, "p", "o")  # welke van de twee klopt, weten we niet
        elif pct is None and korting > MAX_KORTING:
            mis.append(f"{was} naar {p} is {korting:.0%} korting")
            _wis(o, "o")
            o["d"] = re.sub(r" \(elders.*\)", "", d)
    if m := re.search(r"(\d+(?:[.,]\d+)?)\s*(?:euro\s*)?korting", d.lower()):
        af = float(m[1].replace(",", "."))
        if p and was and "o" in o and abs(was - p - af) > 0.02:
            mis.append(f"'{d}' maar {was} naar {p}")
            _wis(o, "p", "o")
        if o.get("r") and af >= o["r"][0]:
            mis.append(f"'{d}' op een product van {o['r'][0]}")
            _wis(o, "r")
    if "v" in o and "p" not in o:
        _wis(o, "v")
    return mis
