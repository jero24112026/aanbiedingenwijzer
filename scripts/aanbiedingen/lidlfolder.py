"""De folder van Lidl. De prijzen staan daar alleen in afbeeldingen, dus Claude leest hem elke week en zet de acties in
data/lidl-folder.json (formaat en werkwijze: README.md). Dit bestand keurt wat er gelezen is en voegt het samen met de
acties van lidl.nl. Klopt er iets niet, dan valt die actie weg.

Zelf draaien vanuit scripts/:
  python3 -m aanbiedingen.lidlfolder haal MAP   zet de pagina's van de nieuwste folder als plaatjes in MAP
  python3 -m aanbiedingen.lidlfolder keur       keurt data/lidl-folder.json
"""
import datetime as dt
import json
import re
import sys
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from .common import UA, classify, norm, offer, today

BESTAND = Path(__file__).resolve().parent.parent.parent / "data" / "lidl-folder.json"
FOLDER = "https://endpoints.leaflets.schwarz/v4/flyer?flyer_identifier={}&region_id=0"
VULWOORDEN = {"met", "van", "voor", "alle", "mini", "per", "stuk", "stuks", "verse", "select", "chef", "deluxe", "snack"}


def fouten(r: dict, tot: str) -> list[str]:
    """Wat er niet klopt aan een gelezen actie; de folder drukt prijs, oude prijs en percentage af, dus die toetsen we."""
    mis = []
    p, o = r.get("p"), r.get("o")
    prijzen, oud = (x if isinstance(x, list) else [x] if x else [] for x in (p, o))
    if not r.get("n") or not prijzen or not all(0 < x < 200 for x in prijzen + oud):
        return ["naam of prijs ontbreekt"]
    if prijzen != sorted(prijzen) or oud != sorted(oud) or oud and oud[0] <= prijzen[-1]:
        mis.append("oude prijs is niet hoger")
    if r.get("k") and len(prijzen) == len(oud) == 1 and abs((1 - prijzen[0] / oud[0]) * 100 - r["k"]) > 1.01:
        mis.append(f"{r['k']}% past niet bij {oud[0]} en {prijzen[0]}")
    try:
        dagen = (dt.date.fromisoformat(tot) - dt.date.fromisoformat(r["a"])).days
        if not 0 <= dagen <= 13:
            mis.append("looptijd klopt niet")
    except (KeyError, TypeError, ValueError):
        mis.append("begindatum ontbreekt")
    return mis


def actie(r: dict, tot: str) -> dict:
    p, o = r["p"], r.get("o")
    d, f = f"{r['k']}% korting" if r.get("k") else "Actieprijs", r.get("f", "")
    if isinstance(p, list):  # de prijs verschilt per soort: wel noemen, niet mee rekenen
        f = ", ".join(x for x in (f, f"{p[0]:.2f} tot {p[1]:.2f}".replace(".", ",")) if x)
        p = o = None
    uit = offer("Lidl", r["n"], f, f"Met Lidl Plus: {d.lower()}" if r.get("plus") else d, r["a"], tot,
                r.get("c") or classify(r["n"]), p, None if isinstance(o, list) else o)
    if isinstance(o, list):
        uit["r"] = o
    return uit


def lees(data: dict | None = None) -> list[dict]:
    """De acties uit alle folders die nog lopen."""
    if data is None:
        data = json.loads(BESTAND.read_text(encoding="utf-8")) if BESTAND.exists() else {}
    out = []
    for folder in data.get("folders", []):
        if folder["tot"] < today():
            continue
        for r in folder["acties"]:
            if mis := fouten(r, folder["tot"]):
                print(f"  Lidl-folder: {r.get('n')} weggelaten ({'; '.join(mis)})", file=sys.stderr)
            else:
                out.append(actie(r, folder["tot"]))
    return out


def _woorden(o: dict) -> set:
    return {w[:6] for w in norm(o["n"]).split() if len(w) > 2 and w not in VULWOORDEN}


def voeg_samen(site: list[dict], folder: list[dict]) -> list[dict]:
    """De site gaat voor: die heeft ook een plaatje. Staat een actie in allebei, dan telt de begindatum uit de folder;
    de site toont een actie al zodra de folder online staat, dagen voordat hij in de winkel geldt."""
    vrij, over = list(site), []
    for f in folder:
        zelfde = [s for s in vrij if s.get("p") and s.get("p") == f.get("p") and s["b"] == f["b"]
                  and s["d"].startswith("Met Lidl Plus") == f["d"].startswith("Met Lidl Plus") and _woorden(s) & _woorden(f)]
        if zelfde:
            s = max(zelfde, key=lambda s: len(_woorden(s) & _woorden(f)))
            s["a"] = max(s["a"], f["a"])
            vrij.remove(s)
        else:
            over.append(f)
    return site + over


def _json(slug: str) -> dict | None:
    try:
        with urllib.request.urlopen(urllib.request.Request(FOLDER.format(slug), headers={"User-Agent": UA}), timeout=30) as r:
            return json.load(r)["flyer"]
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise


def _bewaar(pagina: dict, doel: Path) -> None:
    with urllib.request.urlopen(urllib.request.Request(pagina["zoom"], headers={"User-Agent": UA}), timeout=60) as r:
        (doel / f"p{pagina['number']:02}.jpg").write_bytes(r.read())


def haal(doel: Path) -> None:
    """De nieuwste folder: eerst die van volgende week, anders die van deze week."""
    nu = dt.date.fromisoformat(today())
    for dag in (nu + dt.timedelta(7), nu):
        jaar, week, _ = dag.isocalendar()
        # Lidl vergist zich rond de jaarwisseling in het jaar: week 1 van 2027 heet daar hah-wk1-2026.
        for slug in (f"hah-wk{w}-{j}" for j in (jaar, jaar - 1) for w in dict.fromkeys((week, f"{week:02}"))):
            if (folder := _json(slug)) and folder["offerStartDate"] <= dag.isoformat() <= folder["offerEndDate"]:
                doel.mkdir(parents=True, exist_ok=True)
                with ThreadPoolExecutor(4) as pool:
                    list(pool.map(lambda pagina: _bewaar(pagina, doel), folder["pages"]))
                print(f"{slug}: {folder['title']}, geldig {folder['offerStartDate']} t/m {folder['offerEndDate']}, "
                      f"{len(folder['pages'])} pagina's in {doel}")
                return
    raise SystemExit("Geen folder gevonden. Kijk op https://www.lidl.nl/c/service-contact-folders/s10008124 hoe hij heet.")


def keur() -> int:
    data = json.loads(BESTAND.read_text(encoding="utf-8"))
    slecht = [(r.get("n"), mis) for f in data["folders"] for r in f["acties"] if (mis := fouten(r, f["tot"]))]
    print(f"{sum(len(f['acties']) for f in data['folders'])} acties, {len(slecht)} fout")
    for n, mis in slecht:
        print(f"  {n}: {'; '.join(mis)}")
    return bool(slecht)


if __name__ == "__main__":
    if sys.argv[1:2] == ["haal"] and len(sys.argv) == 3:
        haal(Path(sys.argv[2]))
    elif sys.argv[1:] == ["keur"]:
        sys.exit(keur())
    else:
        sys.exit(__doc__)
