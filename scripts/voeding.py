#!/usr/bin/env python3
"""Allergenen en Nutri-Score van Open Food Facts bij de acties -> data/voeding.json.

Alleen als het merk en alle woorden gelijk zijn. De grootte van het pak mag verschillen: het recept is
hetzelfde. Liever niets dan het verkeerde product: bij "alle soorten", of als het merk meer smaken met die naam
heeft (Hero jam), slaan we de actie over.

De namenlijst komt uit de volledige download (1,6 GB, daarom staat het Nederlandse deel in een cache van een
week). De allergenen staan daar niet goed in en halen we per product op, hooguit 15 per minuut.
Gegevens: Open Food Facts, ODbL. Ze kunnen fouten bevatten; de app verwijst altijd naar het etiket.

    python3 scripts/voeding.py [namenlijst.tsv]
"""
import csv
import datetime as dt
import gzip
import io
import json
import re
import sys
import time
import urllib.request
from collections import Counter, defaultdict
from pathlib import Path

from aanbiedingen.common import norm, today

ROOT = Path(__file__).resolve().parent.parent
UIT = ROOT / "data" / "voeding.json"
EXPORT = "https://static.openfoodfacts.org/data/en.openfoodfacts.org.products.csv.gz"
API = "https://world.openfoodfacts.org/api/v2/product/{}?fields=code,allergens_tags,traces_tags,nutriscore_grade"
KOP = {"User-Agent": "Folderacties/1.0"}
KOLOMMEN = ["code", "product_name", "brands", "quantity"]
GEEN_ETEN = {"drogist", "baby", "huishouden", "dier"}
MAX_PER_KEER = 90  # ruim zes minuten; de rest komt de volgende dag
MAX_DUBBEL = 6  # hetzelfde product staat er vaak vaker in
VERS = 30  # dagen; daarna opnieuw ophalen, want vrijwilligers verbeteren de gegevens

# De veertien allergenen die in de EU op het etiket moeten.
ALLERGENEN = {
    "gluten": "gluten", "milk": "melk", "eggs": "ei", "nuts": "noten", "peanuts": "pinda", "soybeans": "soja",
    "fish": "vis", "crustaceans": "schaaldieren", "molluscs": "weekdieren", "celery": "selderij",
    "mustard": "mosterd", "sesame-seeds": "sesam", "lupin": "lupine", "sulphur-dioxide-and-sulphites": "sulfiet",
}
MAAT = r"(\d+\s*x\s*)?\d+([.,]\d+)?\s*(gram|gr|g|kg|kilo|ml|cl|liter|l|stuks|pack)\b|\b\d+\s*x\b"
REEKS = re.compile(r"\b(alle|m\.?u\.?v|soorten|varianten|diverse|combineren|assorti|of|div)\b|\d\s*(-|/|tot|t/m)\s*\d", re.I)
VULLING = set("ah albert heijn jumbo jumbos s de het en the pak zak fles blik blikjes flessen krat doos tray pack per ca".split())
SMAKEN = 2  # zoveel andere producten van het merk met dezelfde woorden: dan is het een reeks


def woorden(tekst):
    los = norm(re.sub(MAAT, " ", tekst.lower())).split()
    return frozenset(re.sub(r"(en|s)$", "", w) if len(w) > 4 else w for w in los if w not in VULLING)


def merk(tekst):
    """Het eerste merk, als woorden. AH en Albert Heijn zijn hetzelfde."""
    m = norm(tekst.split(",")[0].lower()).replace("albert heijn", "ah")
    return m.split()


def index(rijen):
    """Producten op naam, alleen met een echt merk.

    Bij merkloze producten staat vaak het eerste woord als merk ("Geraspte" bij geraspte kaas). Dat is dan niet
    te onderscheiden van het product van een andere winkel. Een echt merk staat in de naam vooral bij zichzelf.
    """
    rijen = [r for r in rijen if len(r) == 4 and r[1]]
    merken = {" ".join(merk(r[2])) for r in rijen}
    naam, eigen = Counter(), Counter()
    for r in rijen:
        w, b = f" {norm(r[1].lower())} ".replace(" albert heijn ", " ah ").split(), " ".join(merk(r[2]))
        for deel in {" ".join(w[i:i + n]) for n in (1, 2, 3) for i in range(len(w) - n + 1)} & merken:
            naam[deel] += 1
            eigen[deel] += f" {deel} " in f" {b} "
    op_naam, per_merk = defaultdict(list), defaultdict(set)
    for r in rijen:
        m = " ".join(merk(r[2]))
        if m and eigen[m] >= naam[m] * 0.6:
            w = woorden(r[2].split(",")[0] + " " + r[1])
            op_naam[w].append(r)
            per_merk[m].add(w)
    return op_naam, per_merk


def reeks(w, m, per_merk):
    """Alleen de merknaam, of het merk heeft meer met deze woorden (Hero jam aardbei, Hero jam kers)."""
    return not w - woorden(m) or sum(w < k for k in per_merk[m]) >= SMAKEN


def zoek(o, idx):
    """De streepjescodes van precies het product uit de actie, of []."""
    op_naam, per_merk = idx
    naam, extra = o["n"], o.get("f") or ""
    if o.get("c") in GEEN_ETEN or REEKS.search(f"{naam} {extra}"):
        return []
    w = woorden(naam)
    # Het merk moet in de actie staan: "Filet americain" van Aldi is niet die van Jumbo.
    heel = set(norm(naam.lower()).replace("albert heijn", "ah").split())
    raak = [r for r in op_naam.get(w, []) if set(merk(r[2])) <= heel]
    raak = [r for r in raak if not reeks(w, " ".join(merk(r[2])), per_merk)]
    return sorted(r[0] for r in raak)[:MAX_DUBBEL]


def lees_product(p):
    """Antwoord van de API -> {s: Nutri-Score, a: bevat, t: sporen}; onbekende labels laten we weg."""
    def soort(k):
        return [n for e, n in ALLERGENEN.items() if f"en:{e}" in (p.get(k) or [])]
    a = soort("allergens_tags")
    s = p.get("nutriscore_grade")
    return {"s": s if s in tuple("abcde") else "", "a": a, "t": [x for x in soort("traces_tags") if x not in a]}


def samen(codes, producten):
    """Eén regel per actie. Bij dubbele producten: alle allergenen, en alleen een score als ze gelijk zijn."""
    p = [producten[c] for c in codes if c in producten]
    if not p:
        return None
    a = [n for n in ALLERGENEN.values() if any(n in x["a"] for x in p)]
    t = [n for n in ALLERGENEN.values() if n not in a and any(n in x["t"] for x in p)]
    s = {x["s"] for x in p if x["s"]}
    r = {"s": s.pop() if len(s) == 1 else "", "a": a, "t": t}
    return {k: v for k, v in r.items() if v} or None


def namenlijst(pad):
    """Leest de Nederlandse producten uit de cache, of maakt die uit de volledige download."""
    if not pad.exists():
        csv.field_size_limit(10**8)
        tijdelijk = pad.with_suffix(".deel")
        with urllib.request.urlopen(urllib.request.Request(EXPORT, headers=KOP), timeout=120) as r, \
                gzip.open(r) as z, open(tijdelijk, "w", encoding="utf-8") as f:
            rijen = csv.reader(io.TextIOWrapper(z, "utf-8", "replace"), delimiter="\t", quoting=csv.QUOTE_NONE)
            kop = next(rijen)
            kies, land = [kop.index(k) for k in KOLOMMEN], kop.index("countries_tags")
            for x in rijen:
                if len(x) > land and "en:netherlands" in x[land]:
                    f.write("\t".join(x[i] for i in kies) + "\n")
        tijdelijk.rename(pad)
    return [r.split("\t") for r in pad.read_text(encoding="utf-8").splitlines()]


def ophalen(codes, bekend):
    """Haalt nieuwe en verouderde producten op; bij een fout blijft het oude staan."""
    grens = (dt.date.fromisoformat(today()) - dt.timedelta(days=VERS)).isoformat()
    uit = {c: bekend[c] for c in codes if c in bekend}
    nodig = [c for c in codes if c not in uit or uit[c]["op"] <= grens]
    for c in nodig[:MAX_PER_KEER]:
        try:
            with urllib.request.urlopen(urllib.request.Request(API.format(c), headers=KOP), timeout=30) as r:
                uit[c] = {**lees_product(json.load(r).get("product") or {}), "op": today()}
        except Exception as e:  # noqa: BLE001 - één product houdt de rest niet tegen
            print(f"{c}: {e}", file=sys.stderr)
        time.sleep(4.1)
    return uit


def main():
    pad = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/voeding-namen.tsv")
    acties = json.loads((ROOT / "data/offers.json").read_text(encoding="utf-8"))["offers"]
    oud = json.loads(UIT.read_text(encoding="utf-8")) if UIT.exists() else {}
    idx = index(namenlijst(pad))
    raak = {}
    for o in acties:
        k = f'{o["w"]}|{o["n"]}|{o.get("f") or ""}'.lower()
        if codes := zoek(o, idx):
            raak[k] = codes
    producten = ophalen(sorted({c for v in raak.values() for c in v}), oud.get("producten", {}))
    regels = {k: r for k, v in raak.items() if (r := samen(v, producten))}

    def kort(x):
        return json.dumps(x, ensure_ascii=False, separators=(",", ":"))

    def blok(d):
        return "{\n" + ",\n".join(f"{kort(k)}:{kort(d[k])}" for k in sorted(d)) + "\n}"

    UIT.write_text(
        f'{{"bron":"Open Food Facts (openfoodfacts.org), Open Database License 1.0",\n'
        f'"acties":{blok(regels)},\n"producten":{blok(producten)}}}\n', encoding="utf-8")
    print(f"{len(acties)} acties, {len(raak)} gevonden, {sum('s' in r for r in regels.values())} met Nutri-Score, "
          f"{sum('a' in r for r in regels.values())} met allergenen")


if __name__ == "__main__":
    main()
