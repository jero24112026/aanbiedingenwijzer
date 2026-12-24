"""Leest de tekstlaag van een folderpagina van Kruidvat of Trekpleister.

De link onder een actie heet kortaf 'Hansaplast 2E Voor 1 00' of 'Diverse Merken 11 Gratis', terwijl in de folder
'Hansaplast Second Skin' staat, of 'Andrélon, Axe, Dove ...' met 'M.u.v. grootformaten.' en soms 'met je kaart'.
Zo zou de app meer beloven dan de winkel doet. kopje() zoekt bij de link het kopje in de folder en de voorwaarden.
Is niet zeker welk kopje erbij hoort, dan is het antwoord None.
"""
import re

from .common import norm

GEEN_KOP = re.compile(
    r"^(m\.u\.v|keuze uit|alleen|prijsvoorbeeld|gratis|per |geldig|vanaf|lees|inclusief|alles voor|invalid|actievoor|"
    r"steeds|nog geen|de voordeligste|met je kaart|bewaar|laat je|cadeau$|inpakken$|voor de$|feestdagen$|nieuw$|overige|baby$|beauty$|eau de toilette)", re.I)
VOORBEELD_KLAAR = re.compile(r"\d\s*(x|ml|gram|stuks?|liter|pak|rollen)\b|^\d|VOOR|KORT|HALVE|2e$")
VOORWAARDE = re.compile(r"^(m\.u\.v\.|keuze uit|alleen (online|in de winkel))", re.I)
MAAT = re.compile(r"^[\d.,\- en]*\d-?\s*(ml|gram|kilo|liter|stuks|pak|rollen)\b")
SOORTWOORD = re.compile(r"verzorging|styling|kleuring|douche|deo|zeep|pasta|spoeling|borstel|mesjes|apparaat|luier|doekjes|"
                        r"cr[eè]me|serum|fopspe|melk|water$|make up|mascara|tampons")
NIETSZEGGEND = {"kruidvat", "trekpleister", "en", "of", "alle", "diverse", "merken", "verzorging", "bekijk", "men"}


def _regels(tekst: str) -> list:
    tekst = re.split(r"\*1\+1 en 2\+2", tekst or "")[0]
    return [re.sub(r"\s+", " ", r).strip() for r in tekst.split("\n") if r.strip()]


def _loopt_door(vorige: str, regel: str) -> bool:
    return bool(re.search(r"(,|&|-|\ben)$", vorige) or re.match(r"(en |& |-|[a-z])", regel)) and not GEEN_KOP.match(regel) \
        and not re.fullmatch(r"e|v", regel)


def kopjes(tekst: str) -> list:
    """De kopjes van een pagina met de regels die erbij horen: [(kop, [regels])]."""
    uit, voorbeeld, in_kop = [], False, False
    for r in _regels(tekst):
        if re.match(r"prijsvoorbeeld", r, re.I):
            in_kop, voorbeeld = False, not re.search(r"\d\s*(x|ml|gram|stuks?|liter|pak)\b", r)
        elif voorbeeld:
            voorbeeld = not VOORBEELD_KLAAR.search(r)
        elif in_kop and _loopt_door(uit[-1][0], r):
            uit[-1][0] += " " + r
            continue
        elif re.match(r"[A-ZÀ-Ý]", r) and re.search(r"[a-zà-ÿ]{2}", r) and not GEEN_KOP.match(r) and not (
                uit and uit[-1][1] and VOORWAARDE.match(_open_voorwaarde(uit[-1][1]) or "")):
            uit.append([r, []])
            in_kop = True
            continue
        else:
            in_kop = False
        if uit:
            uit[-1][1].append(r)
    return [(re.sub(r"\*+", "", k).strip(), rs) for k, rs in uit]


def _open_voorwaarde(regels: list):
    """Loopt 'M.u.v. ...' nog door op de volgende regel? Een voorwaarde eindigt met een punt."""
    for i in range(len(regels) - 1, max(-1, len(regels) - 5), -1):
        if VOORWAARDE.match(regels[i]):
            return regels[i] if not re.search(r"\.$", " ".join(regels[i:])) else None
    return None


def _voorwaarden(regels: list) -> list:
    uit, i = [], 0
    while i < len(regels):
        if VOORWAARDE.match(regels[i]):
            zin = regels[i]
            while not zin.endswith(".") and i + 1 < len(regels) and len(zin) < 200:
                i += 1
                zin += " " + regels[i]
            if zin.endswith("."):
                uit.append(zin)
        elif i == 0 and MAAT.match(regels[0]) and not (len(regels) > 1 and VOORWAARDE.match(regels[1])):
            uit.append(regels[i])
        i += 1
    return uit


def _woorden(s: str) -> list:
    """'O B Tampons' en 'OB tampons' geven allebei 'ob'."""
    return re.sub(r"\b([a-z0-9]) (?=[a-z0-9]+\b)", r"\1", norm(s)).split()


def _past(woord: str, kop: str) -> bool:
    ws = _woorden(kop)
    los = ws + [a + b for a, b in zip(ws, ws[1:])]
    return woord in los or (len(woord) >= 5 and any(woord in w or (len(w) >= 5 and w in woord) for w in los))


def _actie_erbij(actie: str, regels: list) -> bool:
    if "gratis" in actie:
        return actie.split()[0] in regels
    if "halve" in actie:
        return any("HALVE" in r for r in regels)
    m = re.search(r"(\d+)%|(\d+),(\d\d)", actie)
    getal = m.group(1) or m.group(2) + m.group(3)
    return getal in re.sub(r"\D", "", " ".join(r for r in regels if not re.search(r"\d x \d", r)))


def vaag(naam: str) -> bool:
    """'Diverse Merken': daar heeft niemand iets aan zonder het kopje uit de folder."""
    return bool(re.match(r"diverse\b", norm(naam)))


def kopje(tekst: str, naam: str, actie: str, enige: bool = False, bezet=()):
    """(naam, voorwaarden) uit de folder bij de link `naam` met actietekst `actie`, of None als het niet zeker is.
    enige: dit is de enige actie op deze pagina. bezet: kopjes die al bij een andere link horen."""
    ks = kopjes(tekst)
    huis = [w for w in ("kruidvat", "trekpleister") if w in _woorden(naam)]
    woorden = [w for w in _woorden(naam) if w not in NIETSZEGGEND]
    merk = [w for w in woorden if not SOORTWOORD.search(w)]
    soort = [w for w in woorden if SOORTWOORD.search(w)]
    kan = [(k, rs) for k, rs in ks if any(_past(w, k) for w in merk or soort) and (merk or all(_past(w, k) for w in huis))]
    if len(kan) > 1:  # meer kopjes van hetzelfde merk: dan moet ook het soort product kloppen
        kan = [(k, rs) for k, rs in kan if all(_past(w, k) for w in soort)]
        score = [sum(_past(w, k) for w in merk) * 2 + _actie_erbij(actie, rs) for k, rs in kan]
        kan = [x for x, n in zip(kan, score) if n == max(score)]
    elif not kan and (huis or vaag(naam)):
        vrij = [(k, rs) for k, rs in ks if k not in bezet and all(_past(w, k) for w in huis)]
        kan = [(k, rs) for k, rs in vrij if _actie_erbij(actie, rs)]
        if not kan and enige:
            kan = [(k, rs) for k, rs in vrij if _voorwaarden(rs)]
    kan = [(k, rs) for k, rs in kan if all(x not in norm(naam) or x in norm(k) for x in ("mesjes", "apparaat"))]
    if len(kan) != 1:
        return None
    k, rs = kan[0]
    if huis and not any(_past(w, k) for w in huis):
        k = f"{huis[0].capitalize()} {k}"
    kaart = any(re.search(r"met je kaart", r, re.I) for r in rs) or re.search(r"clubdeals", tekst or "", re.I)
    return k, (["Alleen met klantenkaart."] if kaart else []) + _voorwaarden(rs)
