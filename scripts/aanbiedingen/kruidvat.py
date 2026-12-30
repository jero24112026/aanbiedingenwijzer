"""Kruidvat en Trekpleister (zelfde concern, zelfde opzet): de folder staat op Publitas (folder.kruidvat.nl). kruidvat.nl en trekpleister.nl
weigeren de servers van GitHub, de folders niet.

- folder.kruidvat.nl/ stuurt door naar de lopende folder, met de looptijd in de naam:
  'kruidvat-folder-52-21-december-2026-t-m-27-december-2026'.
- <folder>/spreads.json geeft de pagina's; per spread geeft
  <folder>/page/<2-3>/hotspots_data.json?page=1 de klikbare vlakken.
- Een vlak dat naar een actiepagina linkt (kruidvat.nl/a/<id>/<naam-en-actie>) heeft een titel als
  'Bekijk Kneipp 11 Gratis'. Uit de link halen we de actie ('11-gratis' = 1+1 gratis).

- De naam in de link is kortaf. De volledige naam en de voorwaarden ('M.u.v. multipakken.', 'met je kaart') komen
  uit de tekst van de folderpagina, zie foldertekst.py.

De prijzen in de folder zijn voorbeelden van één product; die nemen we niet over. De app schat het voordeel uit de
actietekst.
"""
import datetime as dt
import re
import urllib.request

from .common import UA, classify, get_json, norm, offer
from .foldertekst import kopje, vaag

CHAINS = ["Kruidvat", "Trekpleister"]
FOLDERS = {"Kruidvat": "https://folder.kruidvat.nl", "Trekpleister": "https://folder.trekpleister.nl"}
MONTHS = {m: i for i, m in enumerate(["januari", "februari", "maart", "april", "mei", "juni", "juli",
                                      "augustus", "september", "oktober", "november", "december"], 1)}
SKIP = re.compile(r"speelgoed|verlichting|kerstverlicht|autostoel|kinderwagen|wipstoel|kussen|games|"
                  r"clubactie|deals|elke dag|stapelkorting|verzending|printer|instax|"
                  r"riverdale|geschenkset|optiek|hoorbatterij|house of")
ONZEKER = "Niet alle producten doen mee, kijk in de folder."
BABY = re.compile(r"opvolg|night pants|zuigeling|ella ?s kitchen|organix|babyvoeding|olvarit")
DEALS = [  # (patroon op het einde van de link, actietekst)
    (r"(\d)(\d)-gratis$", lambda m: f"{m.group(1)}+{m.group(2)} gratis"),
    (r"2e-halve-prijs$", lambda m: "2e halve prijs"),
    (r"2e-voor-(\d+)-(\d\d)$", lambda m: f"2e voor {m.group(1)},{m.group(2)}"),
    (r"2e-(\d+)$", lambda m: f"2e {m.group(1)}% korting"),
    (r"(\d+)-voor-(\d+)-(\d\d)$", lambda m: f"{m.group(1)} voor {m.group(2)},{m.group(3)}"),
    (r"voor-(\d+)-(\d\d)$", lambda m: f"Voor {m.group(1)},{m.group(2)}"),
    (r"(\d+)-(00|50|95|99)-korting$", lambda m: f"{m.group(1)},{m.group(2)} korting"),
    (r"(?<!\d)([1-9]\d?)-korting$", lambda m: f"{m.group(1)}% korting"),
]
TAIL = re.compile(r"\s+(\d\+?\d gratis|2e halve prijs|2e voor \d+[ ,]\d\d|2e \d+|\d+[ ,](?:00|50|95|99) korting|\d+%? korting|"
                  r"\d+ voor \d+[ ,]\d\d|voor \d+[ ,]\d\d)$", re.I)


def _period(slug: str):
    m = re.search(r"(\d{1,2})-([a-z]+)-(\d{4})-t-m-(\d{1,2})-([a-z]+)-(\d{4})", slug)
    if not m:
        raise ValueError(f"geen looptijd in de foldernaam {slug!r}")
    d1, m1, y1, d2, m2, y2 = m.groups()
    return (f"{y1}-{MONTHS[m1]:02d}-{int(d1):02d}", f"{y2}-{MONTHS[m2]:02d}-{int(d2):02d}")


def _begin(a: str, b: str, tekst: str) -> str:
    """De link noemt maandag, maar op de voorkant staat 'Geldig van di 22 t/m zo 27 december': dan geldt dat."""
    m = re.search(r"geldig van [a-z]+ (\d{1,2})(?: ([a-z]+))?(?: \d{4})?\s+t/m", re.sub(r"\s+", " ", tekst or ""), re.I)
    if not m:
        return a
    for n in range(4):
        dag = dt.date.fromisoformat(a) + dt.timedelta(n)
        if dag.day == int(m.group(1)) and dag.isoformat() <= b:
            return dag.isoformat()
    return a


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
    if spreads:
        a = _begin(a, b, " ".join(p.get("text") or "" for p in spreads[0].get("pages") or []))
    out, seen = [], set()
    for spread in spreads:
        pages = spread.get("pages") or []
        key = "-".join(str(p["number"]) for p in pages)
        spots = get_json(f"{base}/{slug}/page/{key}/hotspots_data.json?page=1")
        for n, h in lees_spread(pages, spots):
            if norm(n[0]) not in seen:
                seen.add(norm(n[0]))
                out.append(offer(chain, n[0], n[1], h, a, b, categorie(n[0])))
    return out


def categorie(name: str) -> str:
    if BABY.search(norm(name)):
        return "baby"
    c = "huishouden" if re.search(r"^(robijn|ariel|omo|swiffer|vanish)\b", norm(name)) else classify(name, "", "drogist")
    return "drogist" if c in ("dranken", "boodschappen") else c  # 'Micellair water' is geen drank


def lees_spread(pages: list, spots: list) -> list:
    """De acties van twee pagina's naast elkaar: [((naam, voorwaarden), actietekst)]."""
    links = []
    for h in spots:
        d = _deal(h.get("url")) if h.get("type") == "externalLink" else None
        name = re.sub(r"^(bekijk\s+)+", "", (h.get("title") or "").strip(), flags=re.I)
        name = re.sub(r"\bVms\b", "vitamine, mineralen en supplementen", TAIL.sub("", name).strip())
        if d and name:
            rechts = len(pages) > 1 and ((h.get("position") or {}).get("left") or 0) >= 0.5
            links.append((name, d, pages[1 if rechts else 0].get("text") or ""))
    uit, bezet = {}, set()
    for i in sorted(range(len(links)), key=lambda i: vaag(links[i][0])):  # 'Diverse Merken' als laatste
        name, d, tekst = links[i]
        k = kopje(tekst, name, d, sum(x[2] is tekst for x in links) == 1, bezet)
        if k:
            bezet.add(k[0])
        elif vaag(name):
            continue
        vol, voorwaarden = k or (name, [ONZEKER])
        vol = vol.replace("opvolg- en ", "opvolgmelk en ")
        if not SKIP.search(norm(name)) and not SKIP.search(norm(vol)):
            uit[i] = ((vol, " ".join(voorwaarden)), d)
    return [uit[i] for i in sorted(uit)]
