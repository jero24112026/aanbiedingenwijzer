"""Kruidvat en Trekpleister (zelfde concern, zelfde opzet): de folder staat op Publitas (folder.kruidvat.nl). kruidvat.nl en trekpleister.nl
weigeren de servers van GitHub, de folders niet.

- folder.kruidvat.nl/ stuurt door naar de lopende folder, met de looptijd in de naam:
  'kruidvat-folder-52-21-december-2026-t-m-27-december-2026'.
- <folder>/spreads.json geeft de pagina's; per spread geeft
  <folder>/page/<2-3>/hotspots_data.json?page=1 de klikbare vlakken.
- Een vlak dat naar een actiepagina linkt (kruidvat.nl/a/<id>/<naam-en-actie>) heeft een titel als
  'Bekijk Kneipp 11 Gratis'. Uit de link halen we de actie ('11-gratis' = 1+1 gratis).

De folder noemt bij die acties geen prijs; de app schat het voordeel uit de actietekst.
"""
import re

import urllib.request

from .common import UA, classify, get_json, norm, offer

CHAINS = ["Kruidvat", "Trekpleister"]
FOLDERS = {"Kruidvat": "https://folder.kruidvat.nl", "Trekpleister": "https://folder.trekpleister.nl"}
MONTHS = {m: i for i, m in enumerate(["januari", "februari", "maart", "april", "mei", "juni", "juli",
                                      "augustus", "september", "oktober", "november", "december"], 1)}
SKIP = re.compile(r"speelgoed|verlichting|kerstverlicht|autostoel|kinderwagen|wipstoel|kussen|games|"
                  r"clubactie|deals|elke dag|stapelkorting|verzending|printer|instax")
BABY = re.compile(r"opvolgmelk|zuigeling|ellas kitchen|babyvoeding|olvarit")
DEALS = [  # (patroon op het einde van de link, actietekst)
    (r"(\d)(\d)-gratis$", lambda m: f"{m.group(1)}+{m.group(2)} gratis"),
    (r"2e-halve-prijs$", lambda m: "2e halve prijs"),
    (r"2e-voor-(\d+)-(\d\d)$", lambda m: f"2e voor {m.group(1)},{m.group(2)}"),
    (r"2e-(\d+)$", lambda m: f"2e {m.group(1)}% korting"),
    (r"(\d+)-voor-(\d+)-(\d\d)$", lambda m: f"{m.group(1)} voor {m.group(2)},{m.group(3)}"),
    (r"voor-(\d+)-(\d\d)$", lambda m: f"Voor {m.group(1)},{m.group(2)}"),
    (r"(\d+)-korting$", lambda m: f"{m.group(1)}% korting"),
]
TAIL = re.compile(r"\s+(\d\+?\d gratis|2e halve prijs|2e voor \d+[ ,]\d\d|2e \d+|\d+%? korting|"
                  r"\d+ voor \d+[ ,]\d\d|voor \d+[ ,]\d\d)$", re.I)


def _period(slug: str):
    m = re.search(r"(\d{1,2})-([a-z]+)-(\d{4})-t-m-(\d{1,2})-([a-z]+)-(\d{4})", slug)
    if not m:
        raise ValueError(f"geen looptijd in de foldernaam {slug!r}")
    d1, m1, y1, d2, m2, y2 = m.groups()
    return (f"{y1}-{MONTHS[m1]:02d}-{int(d1):02d}", f"{y2}-{MONTHS[m2]:02d}-{int(d2):02d}")


def _deal(url: str):
    m = re.search(r"/a/\d+/([a-z0-9\-]+)", url or "")  # kruidvat.nl/a/... en trekpleister.nl/a/...
    if not m:
        return None
    for pat, fmt in DEALS:
        mm = re.search(pat, m.group(1))
        if mm:
            return fmt(mm)
    return None


def fetch(chain="Kruidvat"):
    base = FOLDERS[chain]
    with urllib.request.urlopen(urllib.request.Request(base + "/", headers={"User-Agent": UA}), timeout=30) as r:
        slug = r.geturl().rstrip("/").split("/")[-1]
    a, b = _period(slug)
    spreads = get_json(f"{base}/{slug}/spreads.json")
    out, seen = [], set()
    for spread in spreads:
        key = "-".join(str(p["number"]) for p in spread.get("pages") or [])
        for h in get_json(f"{base}/{slug}/page/{key}/hotspots_data.json?page=1"):
            if h.get("type") != "externalLink":
                continue
            d = _deal(h.get("url"))
            name = re.sub(r"^(bekijk\s+)+", "", (h.get("title") or "").strip(), flags=re.I)
            name = TAIL.sub("", name).strip()
            if not d or not name or SKIP.search(norm(name)) or norm(name) in seen:
                continue
            seen.add(norm(name))
            c = "baby" if BABY.search(norm(name)) else classify(name, "", "drogist")
            if c in ("dranken", "boodschappen"):
                c = "drogist"  # 'Micellair water' is geen drank: dit zijn drogisterijen
            out.append(offer(chain, name, "", d, a, b, c))
    return out
