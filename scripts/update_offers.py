#!/usr/bin/env python3
"""Werkt offers.json bij met de actuele acties van de winkels.

Per winkel haalt een ophaler (scripts/aanbiedingen/) de acties van de eigen website.
Lukt dat, dan vervangen de nieuwe acties die van die winkel. Mislukt het, of komt er
verdacht weinig terug, dan blijven de oude acties van die winkel staan. Daarna gaan
alle verlopen acties eruit (einddatum vóór vandaag, Nederlandse tijd).

Gebruik:
  python3 scripts/update_offers.py               # alles bijwerken
  python3 scripts/update_offers.py --only Jumbo  # één winkel (handig bij testen)
  python3 scripts/update_offers.py --dry-run     # niets wegschrijven
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import sys
import traceback
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from aanbiedingen import action, ah, aldi, detailresult, diegrenze, hoogvliet, jumbo, kruidvat, lidl, nettorama, plus, poiesz, vomar  # noqa: E402
from aanbiedingen.common import SPULLEN, TZ, norm, today  # noqa: E402
from aanbiedingen import herken  # noqa: E402
from aanbiedingen.keuring import keur  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
OFFERS = ROOT / "data" / "offers.json"

# (naam in het overzicht, winkels die deze ophaler levert, functie)
FETCHERS = [
    ("Albert Heijn + Etos", ["Albert Heijn", "Etos"], ah.fetch),
    ("Jumbo", ["Jumbo"], jumbo.fetch),
    ("Dirk", ["Dirk"], detailresult.fetch_dirk),
    ("Dekamarkt", ["Dekamarkt"], detailresult.fetch_dekamarkt),
    ("Plus", ["Plus"], plus.fetch),
    ("Hoogvliet", ["Hoogvliet"], hoogvliet.fetch),
    ("Poiesz", ["Poiesz"], poiesz.fetch),
    ("Aldi", ["Aldi"], aldi.fetch),
    ("Lidl", ["Lidl"], lidl.fetch),
    ("Action", ["Action"], action.fetch),
    ("Die Grenze", ["Die Grenze"], diegrenze.fetch),
    ("Vomar", ["Vomar"], vomar.fetch),
    ("Nettorama", ["Nettorama"], nettorama.fetch),
    ("Kruidvat", ["Kruidvat"], kruidvat.fetch),
    ("Trekpleister", ["Trekpleister"], lambda: kruidvat.fetch("Trekpleister")),
]

MIN_OFFERS = 5          # minder acties dan dit van een winkel: wantrouwen
MIN_SHARE = 0.3         # minder dan 30% van wat er nu geldig staat: wantrouwen
REQUIRED = ("w", "n", "a", "b", "c")
CATS = {"boodschappen", "dranken", "drogist", "baby", "dier", "huishouden"}


def valid(o: dict) -> bool:
    if not all(o.get(k) for k in REQUIRED) or o["c"] not in CATS:
        return False
    try:
        a, b = dt.date.fromisoformat(o["a"]), dt.date.fromisoformat(o["b"])
    except ValueError:
        return False
    return a <= b and not SPULLEN.search(norm(o["n"]))


def write(path: Path, updated: str, offers: list[dict]) -> None:
    """Eén actie per regel: kleine, leesbare verschillen in git."""
    lines = [json.dumps(o, ensure_ascii=False, separators=(",", ":")) for o in offers]
    body = ",\n".join(lines)
    text = (f'{{"updated":{json.dumps(updated)},"bron":"websites van de winkels zelf","offers":[\n'
            f"{body}\n]}}\n")
    path.write_text(text, encoding="utf-8")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", action="append", help="alleen deze ophaler(s) draaien")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    old = json.loads(OFFERS.read_text(encoding="utf-8"))
    day = today()
    current = [o for o in old.get("offers", []) if o.get("b", "") >= day]
    report, fresh_by_chain, failed = [], {}, []

    for name, chains, fn in FETCHERS:
        if args.only and name not in args.only and not set(chains) & set(args.only):
            continue
        before = sum(1 for o in current if o.get("w") in chains)
        try:
            got = [o for o in fn() if valid(o) and o["b"] >= day]
        except Exception as e:  # noqa: BLE001
            traceback.print_exc()
            report.append((name, before, None, f"mislukt: {e}"[:160]))
            failed.append(name)
            continue
        per_chain = {c: [o for o in got if o["w"] == c] for c in chains}
        notes = []
        for chain, offers in per_chain.items():
            prev = sum(1 for o in current if o.get("w") == chain)
            if len(offers) < MIN_OFFERS or len(offers) < MIN_SHARE * prev:
                notes.append(f"{chain}: maar {len(offers)} acties (was {prev}), oude acties blijven staan")
                failed.append(chain)
                continue
            fresh_by_chain[chain] = offers
        report.append((name, before, len(got), "; ".join(notes) or "ok"))

    kept = [o for o in current if o.get("w") not in fresh_by_chain]
    merged = kept + [o for offers in fresh_by_chain.values() for o in offers]
    # Elke prijs keuren: wat niet bij de actietekst past, gaat eruit.
    gekeurd = [(o, mis) for o in merged if (mis := keur(o))]
    print(f"\nKeuring: bij {len(gekeurd)} van {len(merged)} acties een prijs weggehaald of verbeterd.")
    for o, mis in gekeurd:
        print(f"  {o['w']}: {o['n']} ({'; '.join(mis)})")
    # Uitzoeken wat een product is als de winkel het niet zegt; wat overblijft, komt in data/twijfel.json.
    for o in merged:
        if o["w"] in fresh_by_chain:
            herken.bewijs(o)
    twijfel = herken.verwerk(merged, herken.lees(), herken.woordenlijst())
    print(f"Herkend: bij {sum('s' in o for o in merged)} acties staat erbij wat het is, {len(twijfel)} producten zijn nog onduidelijk.")
    # Ontdubbelen en sorteren: per winkel, dan op begindatum en naam.
    uniq = {}
    for o in merged:
        uniq.setdefault((o["w"], o["n"], o.get("f", ""), o["a"], o["b"]), o)
    merged = sorted(uniq.values(), key=lambda o: (o["w"], o["a"], o["c"], o["n"].lower()))

    print(f"\nVandaag: {day}. Acties nu: {len(old.get('offers', []))}, verlopen: "
          f"{len(old.get('offers', [])) - len(current)}, na bijwerken: {len(merged)}\n")
    print(f"{'Ophaler':22} {'voor':>5} {'nieuw':>6}  status")
    for name, before, got, status in report:
        print(f"{name:22} {before:>5} {got if got is not None else '-':>6}  {status}")

    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a", encoding="utf-8") as fh:
            fh.write(f"### Acties bijgewerkt ({day})\n\n| Ophaler | Voor | Nieuw | Status |\n|---|---:|---:|---|\n")
            for name, before, got, status in report:
                fh.write(f"| {name} | {before} | {got if got is not None else '-'} | {status} |\n")
            if gekeurd:
                fh.write(f"\nKeuring: bij {len(gekeurd)} acties een onmogelijke prijs weggehaald of verbeterd.\n")
            fh.write(f"\nTotaal na bijwerken: **{len(merged)}** acties.\n")

    if not args.dry_run:
        if not args.only:
            herken.schrijf_twijfel(twijfel)
        old_set = sorted(json.dumps(o, sort_keys=True) for o in old.get("offers", []))
        new_set = sorted(json.dumps(o, sort_keys=True) for o in merged)
        if old_set != new_set:
            stamp = dt.datetime.now(TZ).strftime("%Y-%m-%dT%H:%M%z")
            stamp = stamp[:-2] + ":" + stamp[-2:]
            write(OFFERS, stamp, merged)
            print("\noffers.json bijgewerkt.")
        else:
            print("\nGeen wijzigingen.")
    # Exitcode 0 zolang er iets bruikbaars is; mislukte winkels staan in het overzicht.
    return 1 if failed and not fresh_by_chain else 0


if __name__ == "__main__":
    sys.exit(main())
