#!/usr/bin/env python3
"""Controle bij elke pull request: houdt de app licht en AVG-proof.

Keurt af als de app iets van een ander domein laadt, tracking bevat,
een code- of opmaakbestand te groot wordt, of de acties niet kloppen.
Draait zonder extra pakketten:  python3 scripts/controle.py
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
APP = [ROOT / "index.html", ROOT / "logboek.html", ROOT / "sw.js", *sorted((ROOT / "css").glob("*.css")), *sorted((ROOT / "js").glob("*.js"))]
MAX_KB = 40

# Domeinen die de app wel mag noemen (alleen als tekst of link, niet om iets te laden).
# AH en Jumbo: links van "Online bestellen", die pas openen als de gebruiker erop tikt.
# Lidl: de link naar Lidl Plus bij de klantenkaarten (js/klantenkaart.js), ook pas na een tik.
# Google Agenda en Outlook: knoppen om het weekmenu te koppelen (js/agenda.js), ook pas na een tik.
# Open Food Facts en de licentie: de bronvermelding in de voettekst, verplicht bij data/voeding.json.
TOEGESTAAN: set[str] = {"www.ah.nl", "www.jumbo.com", "www.lidl.nl", "calendar.google.com", "outlook.live.com",
                        "openfoodfacts.org", "opendatacommons.org"}
# Het eigen Supabase-project (inloggen en pakketten, zie js/account.js). Niets anders.
# En het eigen programma bij Cloudflare dat handgeschreven briefjes leest (js/handschrift.js).
TOEGESTAAN_ACHTER = (".supabase.co", ".workers.dev")
TRACKING = re.compile(r"gtag\(|google-analytics|googletagmanager|analytics\.js|fbq\(|hotjar|matomo|plausible|document\.cookie", re.I)
URL = re.compile(r"https?://([a-z0-9.-]+)", re.I)
VELDEN = {"w", "n", "f", "d", "p", "o", "r", "v", "s", "a", "b", "c"}
CATEGORIEEN = {"boodschappen", "dranken", "drogist", "baby", "dier", "huishouden"}

fouten = []
for f in APP:
    tekst = f.read_text(encoding="utf-8")
    naam = f.relative_to(ROOT)
    kb = len(tekst.encode()) / 1024
    if kb > MAX_KB:
        fouten.append(f"{naam} is {kb:.0f} KB, maximaal {MAX_KB} KB. Splits het bestand op.")
    for domein in sorted({d.lower() for d in URL.findall(tekst)} - TOEGESTAAN):
        if domein.endswith(TOEGESTAAN_ACHTER):
            continue
        fouten.append(f"{naam} noemt {domein}. De app laadt niets van andere websites (AVG).")
    for m in sorted({m.group(0) for m in TRACKING.finditer(tekst)}):
        fouten.append(f"{naam} bevat '{m}'. Geen tracking, analytics of cookies (AVG).")

try:
    data = json.loads((ROOT / "data" / "offers.json").read_text(encoding="utf-8"))
    for i, o in enumerate(data["offers"]):
        if not {"w", "n", "a", "b", "c"} <= o.keys() or o.keys() - VELDEN or o["c"] not in CATEGORIEEN:
            fouten.append(f"data/offers.json: actie {i + 1} heeft niet het formaat uit de README: {o}")
            break
except (OSError, ValueError, KeyError, TypeError) as e:
    fouten.append(f"data/offers.json is niet te lezen: {e}")

for f in fouten:
    print("FOUT:", f)
print(f"{len(APP)} bestanden gecontroleerd, {len(fouten)} fout(en).")
sys.exit(1 if fouten else 0)
