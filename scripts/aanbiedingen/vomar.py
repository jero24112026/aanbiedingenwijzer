"""Vomar: de weekfolder als pdf (view.publitas.com, dezelfde folder als op vomar.nl/acties).

De tekst van de folder staat los, maar in de pdf heeft elke letter een plek, een lettertype en een grootte.
Een actie is een geel prijsvak met daarboven '1+1 GRATIS', '2 PAKKEN' of '500 GRAM' en de doorgestreepte prijs,
en een tekstblok links van het vak of er vlak boven. Per pagina zoeken we de verdeling van blokken over vakken
met de kleinste afstand. Regel: liever een actie minder dan een verkeerde prijs. Een actie vervalt als

- een andere verdeling bijna even goed past, of een teken in de prijs onbekend is;
- de prijs niet klopt met de doorgestreepte prijs en de actie (1+1, 25% korting), of met 'per stuk van .. tot ..';
- de maat boven de prijs een andere is dan in het tekstblok.

Kloppen er meer dan een paar niet, of vinden we bij veel vakken geen product, dan is de opmaak veranderd en stopt
de ophaler: de oude acties blijven dan staan.
"""
import datetime as dt
import io
import re
import urllib.error
import urllib.request

from . import vomarcheck
from .common import UA, classify, clean, eur, get, met_normaal, norm, offer

CHAINS = ["Vomar"]
FOLDERS = ["https://view.publitas.com/folder-deze-week", "https://view.publitas.com/folder-volgende-week"]
MAANDEN = {m: i for i, m in enumerate(["januari", "februari", "maart", "april", "mei", "juni", "juli",
                                       "augustus", "september", "oktober", "november", "december"], 1)}
DAGEN = ["maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag", "zondag"]
# De dag van een dagknaller staat als plaatje in de folder. Volgens Vomar ligt die dag vast; een product dat hier
# niet staat, slaan we over.
KNALLERS = [("hotelkadetten", 0), ("voordeelstuk", 1), ("scharreleieren", 2), ("bananen", 3), ("roomboter ongezouten", 4),
            ("franse kwark", 5), ("croissants", 6)]
# De centen in de prijs zijn één teken voor twee cijfers (kleine letter), of een teken per cijfer (hoofdletter).
CENTEN = {"a": "00", "d": "19", "f": "29", "h": "39", "j": "49", "k": "50", "l": "59", "n": "69", "p": "79", "r": "89", "t": "99"}
NONFOOD = re.compile(r"\bpanty|\bplaid\b|kousen|boxershort|laarzen|frituurpan|lamp\b|glazen\b|snijder|vuurwerk|fontein|batterij|"
                     r"pyjama|\btrolley\b|bewaardoos|theedoek|\bkleur(en)?\b|\b(dames|heren)?maten\b|\bafmeting|\bvermogen\b|\bwatt\b|verkrijgbaar vanaf")
DRANK = re.compile(r"whisky|vodka|\brum\b|tequila|jenever|\bouzo\b|bailey|jack daniel|jim beam|licor 43|malibu|grand marnier|\bport\b|"
                   r"spumante|\bbrut\b|valpolicella|appassimento|drakensberg|bree free|affligem|liefmans|chouffe|breezer|texels|"
                   r"desperados|grolsch|heineken|amstel|monster energy|capri sun|siroop|smoothie|dubbeldrank|coca cola|"
                   r"\bmartini\b|genever|\bvieux\b|passoa|cognac|jagermeister|weissbier|\bleffe\b|\bcorona\b|mixdrank|cremant|stoney creek|"
                   r"party bubbels|bundaberg|royal club|rivella|7up|\bwicky\b")
HUIS = re.compile(r"lenor|vanish|fleuril|mr shine|schimmelvreter|ontstopper|kalkspray")
# De naam is half gelezen, of er staat een voorwaarde bij die we niet kennen: dan vervalt de actie.
VREEMD = re.compile(r"^(of|en|met|voor)\b|\b(of|en|met)$|[,&-]$|\d+[.,]\d\d\b|prijsvoorbeeld|\bper (stuk|pak|kilo)\b", re.I)
VOORWAARDE = re.compile(r"\bgeldig\b|\bt/m \d+ [a-z]+|\balleen (op|geldig|bij)\b|\bvanaf \d+ (stuks|pakken)|\bspaarkaart|\d+\.\d\d", re.I)
MAAT = re.compile(r"(\d+(?:[.,]\d+)?)\s*(gram|kilo|ml|liter|stuks)\b", re.I)


# ---------- van letters naar vakken en blokken ----------

def _regels(chars, dy=0.3, dx=0.9):
    """Losse letters -> regels. Een regel mag licht hellen of springen in grootte ('500 GRAM')."""
    out = []
    for c in sorted(chars, key=lambda c: c["x0"]):
        beste = None
        for r in out:
            v = r[-1]
            g = min(v["size"], c["size"])
            if abs(v["bottom"] - c["bottom"]) < dy * g and -g < c["x0"] - v["x1"] < dx * g:
                if beste is None or abs(v["bottom"] - c["bottom"]) < abs(beste[-1]["bottom"] - c["bottom"]):
                    beste = r
        if beste is None:
            out.append([c])
        else:
            beste.append(c)
    return out


def _vak(cs):
    return min(c["x0"] for c in cs), min(c["top"] for c in cs), max(c["x1"] for c in cs), max(c["bottom"] for c in cs)


def _tekst(cs):
    t, v = "", None  # spaties staan soms op een andere plek dan je ziet: het gat tussen de letters telt
    for c in cs:
        if not c["text"].strip():
            continue
        if v and c["x0"] - v["x1"] > 0.16 * min(c["size"], v["size"]):
            t += " "
        t += c["text"]
        v = c
    return clean(t)


def prijs(cs):
    """De tekens van de grote prijs -> bedrag, of None als er iets in staat wat we niet kennen."""
    cs = sorted((c for c in cs if c["text"].strip()), key=lambda c: c["x0"])
    groot = max(c["size"] for c in cs)
    cijfers = [c for c in cs if c["text"].isdigit()]
    centen = [c for c in cijfers if c["size"] < 0.85 * groot]
    letters = "".join(c["text"] for c in cs if c["text"].isalpha())
    punt = next((c for c in cs if c["text"] == "."), None)
    if centen:  # '1' groot en '59' klein
        heel, cent = [c for c in cijfers if c not in centen], "".join(c["text"] for c in centen)
    elif letters:
        heel = cijfers
        if len(letters) == 1:
            cent = CENTEN.get(letters, "")
        else:  # A-J is 0-9 voor het eerste cijfer, N-W voor het tweede
            a, b = ord(letters[0]) - 65, ord(letters[1]) - 78
            cent = f"{a}{b}" if len(letters) == 2 and 0 <= a <= 9 and 0 <= b <= 9 else ""
    elif punt and any(c["text"] in "-–" for c in cs):
        heel, cent = cijfers, "00"
    elif punt:
        heel = [c for c in cijfers if c["x0"] < punt["x0"]]
        cent = "".join(c["text"] for c in cijfers if c["x0"] > punt["x0"])
    else:
        return None
    heel = "".join(c["text"] for c in heel)
    if not re.fullmatch(r"\d{1,2}", heel) or not re.fullmatch(r"\d\d", cent):
        return None
    if set("".join(c["text"] for c in cs)) - set("0123456789.-–" + letters):
        return None
    return float(f"{heel}.{cent}")


def _prijsvakken(chars):
    """De gele vakken: grote prijs, doorgestreepte prijs en de zwarte balk erboven."""
    groot = [c for c in chars if "VomarIJ" in c["font"] and c["size"] > 20 and c["text"].strip()]
    vakken, over = [], []
    rijen = []
    for c in sorted(groot, key=lambda c: c["x0"]):  # de centen staan hoger en kleiner, direct achter de euro's
        rij = next((r for r in rijen if c["x0"] - max(k["x1"] for k in r) < 0.2 * c["size"]
                    and abs(c["top"] - min(k["top"] for k in r)) < 0.45 * c["size"]), None)
        rij.append(c) if rij else rijen.append([c])
    for r in rijen:
        s = max(c["size"] for c in r)
        x0, y0, x1, y1 = _vak([c for c in r if c["size"] == s])
        x1 = max(c["x1"] for c in r)
        m = (x0 + x1) / 2
        was = [c for c in chars if abs((c["x0"] + c["x1"]) / 2 - m) < 1.3 * s and re.search("Book|Black", c["font"]) and 0.155 * s < c["size"] < 0.3 * s and y0 - 0.42 * s < c["top"] < y0 - 0.1 * s
               and re.fullmatch(r"[\d.,\- ]", c["text"])]
        if was:  # cijfers uit de omschrijving ernaast zijn kleiner dan de doorgestreepte prijs
            was = [c for c in was if c["size"] > 0.93 * max(k["size"] for k in was)]
        rand = min([c["top"] for c in was] + [y0])
        zwart = [c for c in chars if re.search(r"Black|Ultra", c["font"]) and c["size"] > 0.22 * s and c["text"].strip()
                 and not any(c is w for w in was)]
        kop, ruim = [], 0.16 if was else 0.45
        while rand > y0 - 2.1 * s:  # rij voor rij omhoog, zolang het aansluit
            rij = [c for c in zwart if abs((c["x0"] + c["x1"]) / 2 - m) < s and not any(c is k for k in kop)
                   and c["top"] < rand and rand - c["bottom"] < ruim * s and c["bottom"] - rand < 0.55 * s]
            if not rij:
                break
            for c in sorted(zwart, key=lambda c: abs(c["x0"] - m)):  # de rest van de rij: '50% korting' is breder dan de prijs
                if c["bottom"] < y0 + 3 and not any(c is k for k in kop + rij):
                    h = 0.3 * c["size"]
                    gat = [max(c["x0"] - k["x1"], k["x0"] - c["x1"]) for k in rij if k["top"] < c["bottom"] - h and k["bottom"] > c["top"] + h]
                    if gat and min(gat) < 0.45 * c["size"]:
                        rij.append(c)
            kop, ruim = kop + rij, 0.16
            rand = min(c["top"] for c in rij)
        was = sorted((c for c in was if c["text"].strip()), key=lambda c: c["x0"])
        was_t = "".join(c["text"] for c in was)
        if was_t and (not re.fullmatch(r"\d+\.\d\d(-\d+\.\d\d)?", was_t) or any(b["x0"] - a["x1"] > a["size"] for a, b in zip(was, was[1:]))):
            was_t = "0.00"  # half gelezen: past nooit, dus de actie vervalt
        regels = [k for f in ("Ultra", "Black") for k in _regels([c for c in kop if f in c["font"]], dy=0.45)]
        regels.sort(key=lambda r: _vak(r)[1])
        vakken.append({"s": s, "prijs": prijs(r), "ruw": "".join(c["text"] for c in sorted(r, key=lambda c: c["x0"])),
                       "was": [float(b) for b in re.findall(r"\d+\.\d\d", was_t)],
                       "kop": " ".join(_tekst(k).replace(" ", "") for k in regels),
                       "vak": (m - 0.8 * s, rand, m + 0.8 * s, y0 + 1.15 * s)})
        over += kop + was + r
    return vakken, over


def _blokken(chars):
    """Tekstblokken: regels onder elkaar met dezelfde kantlijn. Vet en groter is de naam, de rest de omschrijving."""
    tekst = [c for c in chars if re.search(r"Gotham-?(Book|Bold)", c["font"]) and 4.5 < c["size"] < 22]
    regels = []
    for r in _regels(tekst, dy=0.15, dx=0.8):
        if not _tekst(r) or re.match(r"Acties zijn geldig|Alle scherpe dagacties", _tekst(r)):
            continue
        while not r[0]["text"].strip():
            r = r[1:]
        while not r[-1]["text"].strip():
            r = r[:-1]
        regels.append({"cs": r, "t": _tekst(r), "vak": _vak(r), "vet": "Bold" in r[0]["font"], "s": r[0]["size"]})
    regels.sort(key=lambda r: (r["vak"][1], r["vak"][0]))
    blokken = []
    for r in regels:
        for b in reversed(blokken):
            v = b[-1]
            inspring = r["vak"][0] - b[0]["vak"][0]  # een opsomming springt soms in
            if (abs(inspring) < 2.5 or 0 < inspring < 12 and any("•" in q["t"] for q in b)) and -0.3 * r["s"] < r["vak"][1] - v["vak"][3] < 0.45 * r["s"]:
                nieuw = re.match(r"OP=OP", r["t"]) or (r["vet"] and not v["vet"] and "Bold" not in v["cs"][-1]["font"] and not re.match(r"of ", r["t"]))
                if not nieuw:
                    b.append(r)
                    break
        else:
            blokken.append([r])
    for b in list(blokken):  # '.. of Chocomel Protein' hoort bij het product erboven, ook met wat meer wit ertussen
        eerste = next((r["t"] for r in b if r["vet"]), "")
        if eerste.startswith("of "):
            boven = [q for q in blokken if q is not b and abs(q[0]["vak"][0] - b[0]["vak"][0]) < 2.5
                     and 0 <= b[0]["vak"][1] - q[-1]["vak"][3] < 1.5 * b[0]["s"]]
            if len(boven) == 1:
                boven[0].extend(b)
                blokken = [q for q in blokken if q is not b]
    out = []
    for b in blokken:
        boek = [c["size"] for r in b for c in r["cs"] if "Book" in c["font"]]
        klein = min(boek) if boek else 0
        naam, oms, label = [], [], []
        for r in b:
            for vet, stuk in _stukken(r["cs"]):
                t = _tekst(stuk)
                if not t:
                    continue
                if vet and (stuk[0]["size"] > 1.2 * klein if klein else stuk[0]["size"] >= max(q["s"] for q in b) - 0.5):
                    naam.append(t)
                    if oms and oms[-1] != "of" and t.startswith("of "):
                        oms.append("of")
                elif vet and not naam:
                    label.append(t)
                else:
                    oms.append(t)
        x = [r["vak"] for r in b]
        out.append({"naam": _plak(naam), "label": " ".join(label), "oms": re.sub(r"\.? of$", "", _plak(oms)),
                    "vak": (min(v[0] for v in x), min(v[1] for v in x), max(v[2] for v in x), max(v[3] for v in x))})
    return out


def _stukken(cs):
    out = []
    for c in cs:
        vet = "Bold" in c["font"]
        if out and (out[-1][0] == vet or not c["text"].strip()):
            out[-1][1].append(c)
        else:
            out.append((vet, [c]))
    return out


def _plak(delen):
    """Regels aan elkaar, met een afgebroken woord weer heel: 'Pers-' + 'sinaasappelen', maar 'Kwark-' + 'of' blijft."""
    t = ""
    for d in delen:
        if t.endswith("-") and re.match(r"[a-z]", d) and not re.match(r"(of|en)\b", d):
            t = t[:-1] + d
        else:
            t += ("" if t.endswith("-") and re.match(r"[A-Z]|\d+ ?(c?l|ml|gram|stuks)", d) else " ") + d
    return clean(t)


# ---------- blokken bij vakken ----------

def _afstand(b, v, ruim=False):
    """Hoe ver ligt een tekstblok van een prijsvak? None: hoort er zeker niet bij."""
    (bx0, by0, bx1, by1), (vx0, vy0, vx1, vy1) = b, v
    if by1 <= vy0 + 8 and min(bx1, vx1) - max(bx0, vx0) > 0.5 * min(bx1 - bx0, vx1 - vx0):
        gat = vy0 - by1
        return max(gat, 0) if gat < 45 else None  # vlak boven het vak
    if (bx0 + bx1) / 2 < vx0 and vy0 - 5 < by1 < vy1 + 15 and vx0 - bx1 < (300 if ruim else max(100, 0.9 * (vx1 - vx0))):
        return max(vx0 - bx1, 0) + 0.3 * abs(vy1 - by1)  # links ervan
    return None


def _verdeel(d, verboden=None):
    """Beste verdeling: zo veel mogelijk paren, dan de kleinste totale afstand. d[vak][blok] = afstand of None."""
    beste = {0: (0, 0.0, ())}
    for i, rij in enumerate(d):
        nieuw = dict(beste)
        for bezet, (n, som, paren) in beste.items():
            for j, a in enumerate(rij):
                if a is None or bezet >> j & 1 or (i, j) == verboden:
                    continue
                k = bezet | 1 << j
                if k not in nieuw or (-n - 1, som + a) < (-nieuw[k][0], nieuw[k][1]):
                    nieuw[k] = (n + 1, som + a, paren + ((i, j),))
        beste = nieuw
    return min(beste.values(), key=lambda t: (-t[0], t[1]))


def lees_pagina(chars):
    """Alle vakken van een pagina, met 'blok' als zeker is welk product erbij hoort en anders 'mis'."""
    vakken, over = _prijsvakken(chars)
    ids = {id(c) for c in over}
    blokken = _blokken([c for c in chars if id(c) not in ids])
    namen = [b for b in blokken if re.search(r"[A-Za-z]{3}", b["naam"]) and not b["naam"].startswith("of ")]
    namen = [b for b in namen if any(_afstand(b["vak"], v["vak"]) is not None for v in vakken)]
    d = [[_afstand(b["vak"], v["vak"]) for b in namen] for v in vakken]
    n, som, paren = _verdeel(d) if namen else (0, 0, ())
    for i, j in paren:
        n2, som2, _ = _verdeel(d, (i, j))
        if n2 == n and som2 - som < 25:
            vakken[i]["mis"] = f"twijfel over het product ({namen[j]['naam']})"
        else:
            vakken[i]["blok"] = namen[j]
    # Een grote actie heeft soms een foto tussen tekst en prijs. Alleen als er precies één blok overblijft.
    los = [b for b in blokken if b["naam"] and not any(v.get("blok") is b for v in vakken)]
    for v in [v for v in vakken if v["s"] > 80 and "blok" not in v and "mis" not in v]:
        kan = [b for b in los if _afstand(b["vak"], v["vak"], True) is not None]
        if len(kan) == 1 and sum(_afstand(kan[0]["vak"], w["vak"], True) is not None for w in vakken if not w.get("blok")) == 1:
            v["blok"] = kan[0]
    for b in blokken:  # voorbeeld en uitzonderingen staan soms los
        m = re.search(r"Prijsvoor-?\s*beeld\s*:?\s*(.*)|(M\.u\.v\..*)", b["oms"], re.I)
        if b["naam"] or not m or not vakken:
            continue
        def ver(v):
            (ax0, ay0, ax1, ay1), (cx0, cy0, cx1, cy1) = b["vak"], v["vak"]
            if v.get("blok"):
                cx0, cy0 = min(cx0, v["blok"]["vak"][0]), min(cy0, v["blok"]["vak"][1])
            return max(cx0 - ax1, ax0 - cx1, 0) + max(cy0 - ay1, ay0 - cy1, 0)
        v = min(vakken, key=ver)
        if ver(v) < 25:
            v["vb" if m.group(2) is None else "muv"] = clean(m.group(1) or m.group(2))
    return vakken


# ---------- van vak naar actie ----------

def _getal(s):
    return float(s.replace(",", "."))


def actie(v, voucher=False):
    """Eén vak -> (naam, inhoud, actietekst, prijs per stuk, [normale prijzen per stuk], voorbeeld). ValueError als iets niet klopt."""
    b, p, was, kop = v.get("blok"), v["prijs"], v["was"], v["kop"]
    if not b:
        raise ValueError(v.get("mis") or "geen product gevonden")
    if p is None:
        raise ValueError(f"onbekend teken in de prijs {v['ruw']!r}")
    if len(was) > 2 or was and (was[0] <= p or was != sorted(was)):
        raise ValueError(f"doorgestreepte prijs {was} past niet bij {p}")
    oms = b["oms"]
    vb = v.get("vb")
    if m := re.search(r"\s*Prijsvoor-?\s*beeld\s*:?\s*(.*)$", oms, re.I):
        vb, oms = clean(m.group(1)), oms[:m.start()]
    van = None
    if m := re.search(r"\.?(?:\s+of)?\s*(Per \d+ ?(?:gram|ml)|Per [a-z]+) van (\d+\.\d\d) ?tot (\d+\.\d\d)\.?", oms, re.I):
        per = f"{m[1]}. " if re.search(r"\d", m[1]) else ""  # 'Per 435 gram van 9.99 tot 10.34': de inhoud blijft staan
        van, oms = (float(m[2]), float(m[3])), clean(f"{oms[:m.start()]}. {per}{oms[m.end():]}").strip(". ")
    k = kop.upper()
    n, d, pct = 1, "Actieprijs", None
    maten = [(_getal(a), e.lower()) for a, e in MAAT.findall(oms)]
    if m := re.search(r"(\d)\s*\+\s*(\d)\s*GRATIS", k):
        n, d = int(m[1]) + int(m[2]), f"{m[1]}+{m[2]} gratis"
        if len(was) != 1 or abs(was[0] * int(m[1]) / n - p) > 0.011:
            raise ValueError(f"{d}, maar {was} wordt {p}")
        p, was = was[0] * int(m[1]) / n / n, [was[0] / n]
    elif m := re.search(r"(TOT)?(\d+)% ?KORTING(?: ?BIJ(\d+)[A-Z]+)?", k):
        pct = int(m[2]) / 100
        hoog = was[-1] if was else 0
        if not was or not -0.0075 < 1 - p / hoog - pct < 0.01 and abs(hoog * (1 - pct) - p) > 0.011:
            raise ValueError(f"{m[0]}, maar {was} wordt {p}")
        if not m[1]:
            if len(was) != 1:
                raise ValueError(f"{m[0]} met twee normale prijzen {was}")
            d = f"{m[2]}% korting" + (f" bij {m[3]} stuks" if m[3] else "")
    elif m := re.search(r"(\d+)(STUKS|PAKKEN|ZAKKEN|FLESSEN|BLIKKEN|POTTEN|BAKKEN|DOZEN|ROLLEN|KRATTEN|BOSSEN|SCHALEN|BEKERS)$", k):
        a = int(m[1])
        eigen = m[2] == "STUKS" and "•" not in oms and {x for x in maten if x[1] == "stuks"} == {(a, "stuks")}
        if eigen and a < 4:
            raise ValueError(f"onduidelijk of {kop} een verpakking is of {a} losse")
        los = m[2] == "STUKS" and (eigen or re.search(r"ZAK|TRAY|PAK|DOOS|SCHAAL|NET", k))
        if not los:
            if a > 12:
                raise ValueError(f"onduidelijk aantal in {kop!r}")
            n, d = a, f"{a} voor {eur(p)}"
            p, was = p / a, [w / a for w in was]
            if any(abs(w * 100 - round(w * 100)) > 0.02 for w in was):
                raise ValueError(f"{d}, maar de normale prijs {v['was']} is geen {a} keer hetzelfde product")
        else:
            oms = oms if maten else clean(f"{oms}. {a} stuks").lstrip(". ")
    elif m := MAAT.search(kop):
        maat = (_getal(m[1]), m[2].lower())
        zelfde = [x for x, e in maten if e == maat[1]]
        if zelfde and maat[0] not in zelfde:
            raise ValueError(f"{kop} boven de prijs, maar {oms!r} bij het product")
        if not maten and not re.search(r"\bkilo\b", oms):
            oms = clean(f"{oms.rstrip('.')}. {m[1].replace('.', ',')} {m[2].lower()}").lstrip(". ")
    elif not re.fullmatch(r"PER[A-Z]+|X*L-[A-Z]+|DUO-?PACK|KILO|VOORDEELSTUK|\d+-PACK", k):
        raise ValueError(f"onbekende kop {kop!r}")
    elif not re.search(r"\d", oms):
        per = re.sub(r"^per", "per ", kop.lower())
        oms = clean(f"{oms.rstrip('.')}. {per[0].upper() + per[1:]}").lstrip(". ")
    if van and was and not van[0] - 0.011 <= was[0] <= van[1] + 0.011:
        raise ValueError(f"normale prijs {was[0]:.2f} valt buiten {van}")
    if van:
        was = list(van)
    elif vb and not was:
        vb = None
    if v.get("muv"):
        oms = clean(f"{oms.rstrip('.')}. {v['muv']}")
    if voucher:
        d = "Met KIK-voucher" if d == "Actieprijs" else f"Met KIK-voucher: {d}"
    label = clean(re.sub(r"OP=OP", "", b["label"]))
    naam = re.sub(r"\s+-(?=[A-Z])", " ", b["naam"])
    if label.upper() == "DIEPVRIES":
        oms = clean(f"{oms.rstrip('.')}. Diepvries")
    elif label:
        naam = f"{label.title() if label.isupper() else label} {naam}".replace("'N", "'n")
    return naam, _kort(oms), d, p, was, vb if not van else None


def _kort(oms):
    """Alleen wat je moet weten: inhoud, soorten en uitzonderingen. Verkooppraat ('Gevuld met ...') geeft bij het zoeken
    het verkeerde product."""
    delen = [z.strip(" .") for z in re.split(r"\.\s+(?=[A-Z0-9•])", oms)]
    delen = [z for z in delen if not re.match(r"gevuld met", z, re.I)]
    return ". ".join(z for z in delen if z and (len(z) < 40 or re.search(r"\d|alle soorten|keuze uit|m\.u\.v|•", z, re.I)))


def looptijd(tekst):
    """'geldig van zondag 20 t/m zaterdag 26 december 2026' -> begin- en einddatum."""
    m = re.search(r"geldig van\s+(?:[a-z]+\s+)?(\d{1,2})\s*([a-z]+)?\s*(\d{4})?\s*t/m\s+(?:[a-z]+\s+)?(\d{1,2})\s+([a-z]+)\s+(\d{4})", tekst.lower())
    if not m or m[5] not in MAANDEN or (m[2] and m[2] not in MAANDEN):
        raise ValueError("geen looptijd in de folder van Vomar")
    b = dt.date(int(m[6]), MAANDEN[m[5]], int(m[4]))
    mnd = MAANDEN[m[2]] if m[2] else b.month
    a = dt.date(int(m[3]) if m[3] else b.year - (mnd > b.month), mnd, int(m[1]))
    if not 0 <= (b - a).days <= 14:
        raise ValueError(f"vreemde looptijd in de folder van Vomar: {a} t/m {b}")
    return a, b


def dagen(chars):
    """'Alléén op donderdag, vrijdag & zaterdag' -> [3, 4, 5]. [] als de pagina de hele week geldt, None als de dagen onduidelijk zijn."""
    regels = [(_tekst(r).lower(), r) for r in _regels(chars, dy=0.2)]
    # Letters van een kop kunnen dubbel staan, en de dag staat los van 'Alléén' op een kalenderblaadje.
    koppen = " ".join(t for t, r in regels if r[0]["size"] > 9.5 and "Book" not in r[0]["font"] and "geldig" not in t and "t/m" not in t)
    los = [i for i, d in enumerate(DAGEN) if d in koppen]
    if not any(re.search(r"\ball[eé]én\b", t) for t, _ in regels):  # een dag of 'weekend' in een kop die we niet kennen: onduidelijk
        return None if los or re.search(r"weekend|\bvandaag\b", koppen) else []
    return los if los and los == list(range(los[0], los[-1] + 1)) else None


def _tekst_los(chars):
    """Alle letters achter elkaar, ook gedraaide en dubbele, om te zien of een woord ergens op de pagina staat."""
    return "".join(c["text"] for c in chars).lower()


def acties(paginas):
    """paginas: per pagina de lijst letters ({text, font, size, x0, x1, top, bottom}) -> acties voor offers.json."""
    a = b = None
    teksten = [" ".join(_tekst(r) for r in sorted(_regels([c for c in p if "Gotham" in c["font"]], dy=0.15), key=lambda r: _vak(r)[1]))
               for p in paginas]
    for t in teksten:
        if "geldig van" in t.lower():
            a, b = looptijd(t)
            break
    if not a:
        raise ValueError("geen looptijd in de folder van Vomar")
    out, mis, fout = [], [], 0
    for nr, (p, t) in enumerate(zip(paginas, teksten), 1):
        if re.search(r"spaarkaart", t, re.I):  # prijzen met een volle spaarkaart zijn geen acties
            continue
        knaller, alleen = "dagacties" in t.lower(), dagen(p)
        vouchers = "voucher" in _tekst_los(p)
        vakken = lees_pagina(p)
        gemengd = any(v["kop"] != v["kop"].upper() for v in vakken)  # een pagina kan een voucher tussen gewone acties hebben
        for v in vakken:
            if v["kop"] == "VOMAR":  # vergelijking met andere winkels, geen actie
                continue
            try:  # boven een prijs met voucher staan kleine letters: 'Per pak' in plaats van 'PER PAK'
                naam, f, d, pr, was, vb = actie(v, v["kop"] != v["kop"].upper())
            except ValueError as e:
                mis.append(f"pagina {nr}: {e}")
                fout += "maar" in str(e) or "teken" in str(e)
                continue
            if (v["kop"] != v["kop"].upper()) != vouchers and (not vouchers or not gemengd):
                mis.append(f"pagina {nr}: niet duidelijk of {naam} een voucher vraagt")
                continue
            if VREEMD.search(naam) or VOORWAARDE.search(f):
                mis.append(f"pagina {nr}: vreemde naam of voorwaarde ({naam}: {f})")
                continue
            if NONFOOD.search(norm(f"{naam} {f}")):
                continue
            van, tot = a, b
            if alleen is None:
                mis.append(f"pagina {nr}: niet duidelijk op welke dagen {naam} geldt")
                continue
            if alleen and not knaller:
                week = [a + dt.timedelta(i) for i in range((b - a).days + 1)]
                van, tot = (next(x for x in week if x.weekday() == i) for i in (alleen[0], alleen[-1]))
                d = f"{d} (alleen {DAGEN[alleen[0]]}{' t/m ' + DAGEN[alleen[-1]] if len(alleen) > 1 else ''})"
            if knaller:
                dag = next((i for w, i in KNALLERS if w in norm(f"{naam} {f} {v['kop']}")), None)
                if dag is None:
                    mis.append(f"pagina {nr}: dagknaller zonder vaste dag ({naam})")
                    continue
                van = tot = next(a + dt.timedelta(i) for i in range(7) if (a + dt.timedelta(i)).weekday() == dag)
                d = f"{d} (alleen {DAGEN[dag]})"
            k = norm(naam)
            c = ("boodschappen" if re.search(r"zwijn|olijfolie", k) else "dranken" if DRANK.search(k) else
                 "huishouden" if HUIS.search(k) else "drogist" if "aquafresh" in k else classify(naam))
            o = offer("Vomar", naam, f, d, van.isoformat(), tot.isoformat(), c, pr, was[0] if len(was) == 1 else None)
            if len(was) == 2:
                o = met_normaal(o, [(w, None) for w in was])
            elif vb and was:
                o["v"] = vb
            if not any((q["n"], q["d"], q.get("p"), q["a"]) == (o["n"], o["d"], o.get("p"), o["a"]) for q in out):
                out.append(o)  # de voorpagina herhaalt acties van binnenin
    print(f"  Vomar {a} t/m {b}: {len(out)} acties, {len(mis)} vakken weggelaten")
    for m in mis:
        print(f"    {m}")
    if fout > 5 or len(mis) > 0.25 * (len(out) + len(mis)):
        raise ValueError(f"opmaak van de folder veranderd? {len(mis)} vakken niet te lezen, {fout} met een prijs die niet klopt")
    return out


def _letters(page):
    """De letters op de pagina, elk een keer: grote letters staan er dubbel in, met een rand en een vulling."""
    uit = {}
    for c in page.chars:
        if 0 <= c["x0"] < page.width:
            sleutel = (c["text"], c["fontname"], round(c["size"]), round(c["x0"]), round(c["top"]))
            uit.setdefault(sleutel, {"text": c["text"], "font": c["fontname"], **{k: round(c[k], 2) for k in ("size", "x0", "x1", "top", "bottom")}})
    return list(uit.values())


def fetch():
    import pdfplumber  # alleen hier nodig

    out = []
    for i, folder in enumerate(FOLDERS):
        try:
            html = get(folder, tries=1 if i else 3)
        except RuntimeError:
            if i:  # de folder van volgende week staat er pas aan het eind van de week
                continue
            raise
        m = re.search(r'"downloadPdfUrl":"(https://view\.publitas\.com/[^"?]+\.pdf)', html)
        if not m:
            raise ValueError(f"geen pdf bij {folder}")
        with urllib.request.urlopen(urllib.request.Request(m[1], headers={"User-Agent": UA}), timeout=120) as r:
            pdf = r.read()
        paginas = []
        with pdfplumber.open(io.BytesIO(pdf)) as doc:
            for page in doc.pages:
                paginas.append(_letters(page))
                page.close()
        out += acties(paginas)
    try:
        lijst = vomarcheck.producten()
    except Exception as e:  # noqa: BLE001  # de controles op de folder zelf zijn dan al geweest
        print(f"  Vomar: vomar.nl niet bereikbaar, prijzen niet vergeleken ({e})")
        return out
    return vomarcheck.controleer(out, lijst)
