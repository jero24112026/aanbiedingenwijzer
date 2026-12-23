#!/usr/bin/env python3
"""Schrijft OVERZICHT.md en data/logboek.json (voor logboek.html): wat de een heeft gewijzigd sinds de laatste upload van de ander.

Leest de pull requests met `gh api`. De zin per wijziging is, in deze volgorde: de tekst in
data/overzicht.json (voor oude pull requests; leeg = weglaten), de regel "In het kort:" uit
de beschrijving, of de titel. De GitHub Action "Overzicht bijwerken" draait dit na elke merge.
"""
import datetime as dt
import json
import re
import subprocess
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent
REPO = "jero24112026/aanbiedingenwijzer"
PAGINA = "https://jero24112026.github.io/aanbiedingenwijzer/logboek.html"
NAMEN = {"jero24112026": "Jelle", "nlx-maker": "Martijn"}
MAANDEN = "jan feb mrt apr mei jun jul aug sep okt nov dec".split()
KORT = re.compile(r"^\*\*In het kort:\*\*[ \t]*(\S.*)$", re.M)


def ophalen() -> list:
    prs, pagina = [], 1
    while True:
        uit = subprocess.run(
            ["gh", "api", f"repos/{REPO}/pulls?state=all&per_page=100&page={pagina}"],
            check=True, capture_output=True, text=True).stdout
        deel = json.loads(uit)
        prs += deel
        if len(deel) < 100:
            return prs
        pagina += 1


def datum(iso: str) -> str:
    d = dt.datetime.fromisoformat(iso.replace("Z", "+00:00")).astimezone(ZoneInfo("Europe/Amsterdam"))
    return f"{d.day} {MAANDEN[d.month - 1]} {d.year} {d:%H:%M}"


def zin(pr: dict, teksten: dict) -> str:
    """De zin voor in het overzicht; leeg als deze pull request er niet in hoort."""
    if str(pr["number"]) in teksten:
        return teksten[str(pr["number"])]
    kort = KORT.search((pr.get("body") or "").replace("\r", ""))
    return kort.group(1).strip() if kort else pr["title"]


def regel(pr: dict, teksten: dict) -> str:
    return f"- {zin(pr, teksten)} ([#{pr['number']}](https://github.com/{REPO}/pull/{pr['number']}))"


def van_ons(prs: list) -> list:
    """Alleen van Jelle en Martijn: de repo is openbaar, dus iedereen kan een pull request openen."""
    return [p for p in prs if (p.get("user") or {}).get("login") in NAMEN]


def logboek(prs: list, teksten: dict) -> dict:
    """De gegevens voor logboek.html, nieuwste eerst."""
    live, wacht, laatste = [], [], {}
    for p in van_ons(prs):
        wie, op = NAMEN[p["user"]["login"]], p.get("merged_at")
        if op:
            laatste[wie] = max(op, laatste.get(wie, ""))
        tekst = zin(p, teksten)
        if not tekst or not (op or p["state"] == "open"):
            continue
        ding = {"nr": p["number"], "wie": wie, "titel": p["title"], "tekst": tekst,
                "link": f"https://github.com/{REPO}/pull/{p['number']}"}
        if op:
            live.append({**ding, "op": op})
        else:
            wacht.append(ding)
    return {"laatste": dict(sorted(laatste.items())),
            "live": sorted(live, key=lambda x: (x["op"], x["nr"]), reverse=True),
            "open": sorted(wacht, key=lambda x: -x["nr"])}


def maak(prs: list, teksten: dict) -> str:
    prs = van_ons(prs)
    wie = lambda p: NAMEN[p["user"]["login"]]  # noqa: E731
    live = sorted((p for p in prs if p.get("merged_at")), key=lambda p: (p["merged_at"], p["number"]))
    laatste = {wie(p): p["merged_at"] for p in live}
    toon = [p for p in live if zin(p, teksten)]

    uit = ["# Wat is er gewijzigd?", "",
           "Overzicht voor Jelle en Martijn. Wordt na elke wijziging vanzelf bijgewerkt; niet met de hand aanpassen.", "",
           f"Makkelijker lezen, met een keuze wie je bent: [logboek]({PAGINA}).", ""]
    getoond = set()
    for lezer, ander in (("Martijn", "Jelle"), ("Jelle", "Martijn")):
        uit += [f"## Voor {lezer}: nieuw van {ander}", ""]
        sinds = laatste.get(lezer, "")
        nieuw = [p for p in toon if wie(p) == ander and p["merged_at"] > sinds]
        moment = f"jouw laatste upload ({datum(sinds)})" if sinds else "het begin"
        if nieuw:
            uit += [f"Sinds {moment} heeft {ander} dit live gezet:", ""]
            uit += [regel(p, teksten) for p in reversed(nieuw)]
            getoond |= {p["number"] for p in nieuw}
        else:
            uit.append(f"Sinds {moment} heeft {ander} niets nieuws live gezet. Eerdere wijzigingen staan onderaan.")
        uit.append("")

    uit += ["## Nog niet live", ""]
    wacht = [p for p in prs if p["state"] == "open" and zin(p, teksten)]
    uit += [f"{regel(p, teksten)}, van {wie(p)}" for p in sorted(wacht, key=lambda p: -p["number"])] or ["Er staat niets open."]

    # Opeenvolgende wijzigingen van dezelfde persoon vormen samen één beurt.
    beurten = []
    for p in (p for p in toon if p["number"] not in getoond):
        if not beurten or wie(beurten[-1][0]) != wie(p):
            beurten.append([])
        beurten[-1].append(p)
    uit += ["", "## Eerder, om en om", ""]
    for b in reversed(beurten):
        van, tot = datum(b[0]["merged_at"]), datum(b[-1]["merged_at"])
        uit += [f"### {wie(b[0])}, {van if van == tot else f'{van} tot {tot}'}", ""]
        uit += [regel(p, teksten) for p in reversed(b)] + [""]
    uit += ["### Jelle, 16 dec 2026", "", "- Eerste versie van de app, met de boodschappen per winkel op looproute.", ""]
    return "\n".join(uit)


if __name__ == "__main__":
    teksten = json.loads((ROOT / "data" / "overzicht.json").read_text(encoding="utf-8"))
    alle = ophalen()
    (ROOT / "OVERZICHT.md").write_text(maak(alle, teksten), encoding="utf-8")
    (ROOT / "data" / "logboek.json").write_text(
        json.dumps(logboek(alle, teksten), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
