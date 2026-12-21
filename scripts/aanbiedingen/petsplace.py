"""Pets Place: de folder op folder.petsplace.nl (Publitas).

petsplace.nl zelf weigert de servers van GitHub af en toe en laadt de acties pas in de browser. De folder linkt
elke actie naar een actiepagina met de actie in de naam, net als bij Kruidvat:
'petsplace.nl/hond/hondenvoer/royal-canin--15-korting' = Royal Canin hondenvoer, 15% korting.
De folder noemt bij die acties geen prijs. De looptijd staat in de tekst:
'Deze aanbiedingen zijn geldig van 30-11-2026 t/m 03-01-2027'.
"""
import re
from urllib.parse import urlparse

from .common import folder_text, hotspots, offer, period, publitas

ROOT = "https://folder.petsplace.nl/"
SKIP = {"kleding", "seizoensdecoratie", "tuin", "tuin--webshop-winkels", "dier--webshop-winkels"}
DIEREN = {"hond": "hond", "kat": "kat", "knaagdier": "knaagdier", "vogel": "vogel", "vis": "vis",
          "paard": "paard", "tuindier": "tuindier"}
DEALS = [
    (r"(\d)-(\d)-gratis$", lambda m: f"{m.group(1)}+{m.group(2)} gratis"),
    (r"2e-halve-prijs$", lambda m: "2e halve prijs"),
    (r"(\d+)-korting$", lambda m: f"{m.group(1)}% korting"),
]
RUIS = re.compile(r"(pets-place-pakker|buitenkansje)-?")
NAMEN = {"hill-s": "Hill's", "pro-plan": "Pro Plan", "bf": "BF"}


def _deal(slug):
    for pat, fmt in DEALS:
        m = re.search(pat, slug)
        if m:
            return fmt(m), slug[:m.start()]
    return None, slug


def _naam(merk: str) -> str:
    merk = RUIS.sub("", merk).strip("-")
    return NAMEN.get(merk) or " ".join(w.capitalize() for w in merk.split("-") if w)


def fetch():
    base, spreads = publitas(ROOT)
    looptijd = period(folder_text(spreads))
    if not looptijd:
        raise ValueError("geen looptijd gevonden in de Pets Place-folder")
    a, b = looptijd
    out, seen = [], set()
    for spread in spreads:
        for h in hotspots(base, spread):
            u = urlparse(h.get("url") or "")
            if h.get("type") != "externalLink" or not u.netloc.endswith("petsplace.nl"):
                continue
            parts = [p for p in u.path.split("/") if p]
            if not parts or parts[0] in SKIP:
                continue
            d, rest = _deal(parts[-1])
            if not d:
                continue
            merk, _, _ = rest.partition("--")
            soort = parts[-2].replace("-", " ") if len(parts) >= 2 else ""
            dier = DIEREN.get(parts[0], "")
            naam = _naam(merk) if "--" in rest else ""
            if naam and soort:
                naam = f"{naam} {soort}"
            elif not naam:
                naam = f"{soort.capitalize()} ({dier})" if soort and dier and soort != dier else soort.capitalize()
            if not naam or (naam, d) in seen:
                continue
            seen.add((naam, d))
            out.append(offer("Pets Place", naam, "", d, a, b, "dier"))
    return out
