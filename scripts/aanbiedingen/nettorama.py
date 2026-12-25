"""Nettorama: de weekfolder op view.publitas.com, dezelfde als op nettorama.nl/actiefolder.

De folder heeft geen pdf. Wel zijn er per pagina een plaatje en de tekst, maar in die tekst staat niet waar iets staat.
Daarom lezen we het plaatje: de rode prijsvakken op kleur, de cijfers met vaste voorbeelden (CIJFERS) en de plek van de
woorden met tesseract. De tekst van de folder is de controle: elke prijs, elk geel label ('2 ZAKKEN') en elke productnaam
moet daar ook staan, en de spelling komt altijd uit de tekst. Per pagina zoeken we de verdeling van producten over
prijsvakken met de kleinste afstand. Regel: liever een actie minder dan een verkeerde prijs. Een actie vervalt als

- de prijs of het label niet in de tekst van de pagina staat;
- het label iets anders zegt dan het product ('PER ZAK' bij een fles);
- een andere verdeling bijna even goed past.

De kratten bier vallen altijd weg: het merk staat daar alleen op de foto. Nodig: tesseract met Nederlands, numpy en Pillow.
"""
import csv
import datetime as dt
import difflib
import io
import os
import re
import subprocess
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from itertools import groupby

from .common import SPULLEN, UA, classify, clean, eur, get, get_json, norm, offer
from .vomar import looptijd

CHAINS = ["Nettorama"]
URL = "https://www.nettorama.nl/actiefolder"
PUBLITAS = "https://view.publitas.com"
ROOD = (228, 0, 43)
# Gemiddelde vorm van elk cijfer in de prijsvakken: 12 bij 16 punten, 0 = rood, f = wit.
CIJFERS = {
    "0": "000019feb6000001cfffffc1000afffffff9006ffffefffe01efffb8ffff08ffff29ffff0efffb0bfffd4ffff40efffb"
         "8fffd03ffff7cfff909ffff2efff51efffb0ffff48ffff30efffbffff900afffffffd1003efffffd2000028cfe810000",
    "1": "000004dffc7100005ffffffd0006fffffff901affffffff35effffffffb0dfffffffff4015affffffd0000affffff700"
         "01fffffff10007ffffffa0000dffffff50004ffffffe0000affffff90000effffff30000efffffa0000039cefa100000",
    "2": "0000005cfc1000001affffa00001cffffff8002dfffffffe01dffffefffe03ffff7efffa009fe4cffff3000219ffff80"
         "00007ffffb000005ffffc100005ffffa100006fffffb81008ffffffff800effffffffa00affffffff9002dedcccee300",
    "3": "000005aefb100006dfffffc0000efffffff8000efffffffe0008fc6cfffe000037effff7007bffffff9004ffffffe600"
         "04ffffffe30001dedffffd0000000affff102768cffffd00cffffffff600efffffff8000cfffffd500007efeb6000000",
    "4": "000000afec72000007fffffe00004ffffffa0002effffff6000bfffffff1008fffdfffc004fffbafff801dffe3efff40"
         "8fffffffffb1effffffffff38ffffffffff206cbbffff97000006fffe00000009fffa0000000cfff700000007dfe2000",
    "5": "00003acefffa0000cffffffe0004fffffffe000bfffffffc004ffffa542000bfffe1000003ffffe710000affffffe500"
         "0cffffffff3001884bffff7000002cffff70158bffffff20cffffffff600fffffffd4000bffffd7100002cea40000000",
    "6": "00000009fd70000001bffff400000bffffe30000affffd200008ffffd200004ffffe300001efffffc81009ffffffffe3"
         "2ffffffffffc7ffffb7fffffcffff25ffffcefffa1dffff6efffcdffffc08ffffffffd200affffffc200005befc60000",
    "7": "004bcdeffe8000bffffffff401fffffffffe05fffffffffa016668ffffd100000cffff4000009ffff8000006ffffb000"
         "002efffe200000cffff6000007ffffc000002effff3000009ffff8000000efffe1000000dfff7000000029ea00000000",
    "8": "000003aee80000006fffffb10007fffffff9004ffffcfffe00afffa7fffe00cfff6efff9009fffffffe2005ffffffd20"
         "04effffff3002efffffffc00affff8ffff30efff64ffff40ffff6efffe00bffffffff5003effffff6000029dfe920000",
    "9": "00005ceb7200000affffffb101bffffffff90affffcefffe4ffffc0dffffbffff31ffffdefffa07ffff9efffdbfffff2"
         "7fffffffff8007fffffffc00001cffffd100008ffffd200008ffffd200006ffffc2000007fffb100000006d900000000",
}

# Woorden op het gele label -> welke verpakking er in de tekst bij het product hoort.
SOORT = {"PAK": "pak", "ZAK": "zak", "ZAKJE": "zak", "SCHAAL": "schaal", "BAK": "bak", "BAKJE": "bak", "FLES": "fles", "BLIK": "blik",
         "BLIKJE": "blik", "POT": "pot", "BEKER": "beker", "DOOS": "doos", "REEP": "reep", "TUBE": "tube", "KUIP": "kuip",
         "SCHOTEL": "schotel", "BOS": "bos", "BUS": "bus", "LITERFLES": "fles", "NET": "net"}
MEERVOUD = {"PAKKEN": "PAK", "ZAKKEN": "ZAK", "ZAKJES": "ZAKJE", "SCHALEN": "SCHAAL", "BAKKEN": "BAK", "BAKJES": "BAKJE",
            "FLESSEN": "FLES", "BLIKKEN": "BLIK", "BLIKJES": "BLIKJE", "POTTEN": "POT", "BEKERS": "BEKER", "DOZEN": "DOOS",
            "REPEN": "REEP", "TUBES": "TUBE", "KUIPJES": "KUIP", "NETTEN": "NET", "BOSSEN": "BOS", "STUKS": "STUK", "ROLLEN": "ROL"}
VERPAKKING = re.compile(r"\b(?:\w*(pak|zak|schaal|bak|fles|blik|pot|beker|doos|reep|tube|kuip|net|bus))(?:jes|je)?\s+(?:ca\. )?\d|\b(flacon|literpak)\b", re.I)
PER = "|".join(sorted(set(SOORT) | {"STUK", "ROL", "KRAT", "TRAY", "KILO"}, key=len, reverse=True))
LABEL = re.compile(rf"PER({PER})|(\d+)(XL|XXL)?({'|'.join(MEERVOUD)})|(\d+(?:/\d+)?)(GRAM|KILO)|NET(\d+)KILO|(ZAK|PAK|DOOS|SCHAAL)(\d+)(?:STUKS|GRAM)"
                   r"|(\d+)EIEREN|(\d+)-?PACK|HEELBROOD|HALFBROOD|LITERFLES|X+L(?:FLES|PAK|ZAK)")
GEEN_PRODUCT = re.compile(r"geldig van|dag!$|^vanaf \w+dag$|voordelige|discount|prijzen|prijswijziging|suggestie|verkrijgbaar|niet in alle|goedkoopste|consumenten|"
                          r"openingstijden|peiling|peildatum|legitimatie|personen|per klant|download|allefolders|nettorama|merkendiscount|"
                          r"^(half |fruitig |robuust )?(droog|zoet|soepel|vol)$|instagram|facebook|combineren|pagina.s|^met gratis|^volg ons|^alle varianten!$|per stuk bij|bij \d stuks|korting", re.I)
OMSCHRIJVING = re.compile(r"\s*(?:,\s*)?\b(?:alle varianten|diverse soorten|bijv\.|OP=OP|m\.u\.v|(?:pak|zak|schaal|bak|fles|blik|pot|beker|doos|reep|tube|"
                          r"kuip|stuk|flacon|bakje|zakje|bus)\b(?: ca\.)? \d|literpak|literfles|\d+(?:[-/.]\d+)* ?(?:gram|ml|stuks|liter|cl)\b)", re.I)
HUIS = re.compile(r"lenor|ariel|finish|dreft|robijn")
DRANK = re.compile(r"kip advocaat|lola luigi|lola \+ luigi|licor 43|brut dargent|chardonnay|sauvignon|merlot|pinot|spumante|moscatel|chianti|crianza|appassimento|"
                   r"chouffe|leffe|appelsientje|dubbelfrisss|taksi|sinaasappelsap")
VER = 420  # verder uit elkaar horen tekst en prijsvak niet bij elkaar
BREED = 1700  # ongeveer, van een paginaplaatje
DROGIST = re.compile(r"\btena\b|studioline|\bwella\b|libresse|garnier|elvive|sanicur|aquafresh")
DAGEN = ["maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag", "zondag"]


# ---------- kijken: vakken, cijfers en woorden ----------

def _vlekken(m, minimaal):
    """Aaneengesloten vlekken in een masker, elk als lijst (rij, kolom)."""
    import numpy as np

    h, w = m.shape
    vrij, out = m.copy(), []
    for y, x in zip(*np.nonzero(m)):
        if not vrij[y, x]:
            continue
        vrij[y, x] = False
        rand, vlek = [(y, x)], []
        while rand:
            i, j = rand.pop()
            vlek.append((i, j))
            for k, n in ((i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1)):
                if 0 <= k < h and 0 <= n < w and vrij[k, n]:
                    vrij[k, n] = False
                    rand.append((k, n))
        if len(vlek) >= minimaal:
            out.append(np.array(vlek))
    return out


def prijsvakken(a):
    """De prijsvakken op een pagina (x0, y0, x1, y1): rood, en op een rode achtergrond geel. Rood van een foto dat eraan
    vast zit, valt af."""
    import numpy as np

    k = a[::4, ::4].astype(int)
    rood = (abs(k[..., 0] - ROOD[0]) < 14) & (k[..., 1] < 28) & (abs(k[..., 2] - ROOD[2]) < 22)
    geel = (k[..., 0] > 225) & (k[..., 1] > 200) & (k[..., 2] < 60)
    smal = rood.copy()  # een punt van de rand af: dan laat het rood van een paprika op de foto los van het vak
    smal[1:-1, 1:-1] &= rood[:-2, 1:-1] & rood[2:, 1:-1] & rood[1:-1, :-2] & rood[1:-1, 2:]
    out = []
    for vlek in _vlekken(rood, 300) + _vlekken(geel, 300) + _vlekken(smal, 300):
        m = np.zeros_like(rood)
        m[vlek[:, 0], vlek[:, 1]] = True
        (y0, x0), (y1, x1) = vlek.min(0), vlek.max(0) + 1
        for _ in range(6):
            stuk = m[y0:y1, x0:x1]
            rij, kol = np.nonzero(stuk.mean(1) > 0.55)[0], np.nonzero(stuk.mean(0) > 0.42)[0]
            if not len(rij) or not len(kol):
                break
            nieuw = (y0 + rij[0], y0 + rij[-1] + 1, x0 + kol[0], x0 + kol[-1] + 1)
            if nieuw == (y0, y1, x0, x1):
                break
            y0, y1, x0, x1 = nieuw
        vak = tuple(int(v) * 4 for v in (x0, y0, x1, y1))
        if x1 - x0 > 45 and y1 - y0 > 30 and 1.35 < (x1 - x0) / (y1 - y0) < 1.85 and all(_ruimte(vak, v) for v in out):
            out.append(vak)
    return out


def lees_cijfer(g):
    """Een zwart-witplaatje van één cijfer -> (afwijking, cijfer). Lijkt het op geen enkel voorbeeld goed: (1, None)."""
    import numpy as np
    from PIL import Image

    rij, kol = np.nonzero(g.any(1))[0], np.nonzero(g.any(0))[0]
    if len(rij) < 10 or len(kol) < 5:
        return 1, None
    g = g[rij[0]:rij[-1] + 1, kol[0]:kol[-1] + 1]
    klein = np.asarray(Image.fromarray((g * 255).astype("uint8")).resize((12, 16), Image.Resampling.BOX)) / 255
    r = sorted((float(abs(np.array([int(c, 16) / 15 for c in v]).reshape(16, 12) - klein).mean()), d) for d, v in CIJFERS.items())
    return r[0] if r[0][0] < 0.07 and r[1][0] - r[0][0] > 0.06 else (1, None)


def _splits(g):
    """Twee cijfers die elkaar raken: de schuine snede waarbij beide helften het best op een cijfer lijken."""
    import numpy as np

    h, w = g.shape
    y, x = np.mgrid[:h, :w]
    beste = (1, None)
    for schuin in (0, 0.15, 0.25):
        links = x + schuin * (y - h / 2)
        for k in range(int(0.35 * w), int(0.75 * w), 3):
            (a, c1), (b, c2) = lees_cijfer(g * (links < k)), lees_cijfer(g * (links >= k))
            if c1 and c2 and a + b < beste[0]:
                beste = a + b, c1 + c2
    return beste[1]


def lees_prijs(a, vak):
    """De cijfers in een prijsvak -> bedrag, of None. De centen zijn kleiner en staan hoger."""
    import numpy as np

    x0, y0, x1, y1 = vak
    stuk = a[y0 + 4:y1 - 4, x0 + 4:x1 - 4].astype(int)
    h = stuk.shape[0]
    geel = np.median(stuk[:6, :, 1]) > 150
    groot, klein = [], []
    for vlek in sorted(_vlekken(stuk[..., 1] < 110 if geel else stuk.min(2) > 200, 60), key=lambda v: v[:, 1].min()):
        (r0, k0), (r1, k1) = vlek.min(0), vlek.max(0) + 1
        if r1 - r0 < 0.22 * h:  # het streepje onder de centen
            continue
        g = np.zeros((r1 - r0, k1 - k0))
        g[vlek[:, 0] - r0, vlek[:, 1] - k0] = 1
        if (r1 - r0) / h <= 0.62:
            klein.append(lees_cijfer(g)[1])
        elif (k1 - k0) / (r1 - r0) > 0.9 and lees_cijfer(g)[1] is None:
            twee = _splits(g) or (None, None)
            groot.append(twee[0])
            klein.append(twee[1])
        else:
            groot.append(lees_cijfer(g)[1])
    if len(klein) != 2 or not 1 <= len(groot) <= 2 or None in groot + klein:
        return None
    return float("".join(groot) + "." + "".join(klein))


def tesseract(masker, psm="11"):
    """Leest een masker (True = letter). Geeft regels van woorden (tekst, x0, y0, x1, y1)."""
    import numpy as np
    from PIL import Image

    b = io.BytesIO()
    Image.fromarray(np.where(masker, 0, 255).astype("uint8")).save(b, "PNG")
    tsv = subprocess.run(["tesseract", "-", "-", "-l", "nld", "--psm", psm, "tsv"], input=b.getvalue(), capture_output=True, check=True,
                         env={**os.environ, "OMP_THREAD_LIMIT": "1"})  # de pagina's gaan al naast elkaar
    regels = {}
    for r in csv.DictReader(io.StringIO(tsv.stdout.decode()), delimiter="\t", quoting=csv.QUOTE_NONE):
        if (r["text"] or "").strip() and float(r["conf"]) > 20:
            x, y = int(r["left"]), int(r["top"])
            regels.setdefault((r["block_num"], r["par_num"], r["line_num"]), []).append(
                (r["text"], x, y, x + int(r["width"]), y + int(r["height"])))
    return list(regels.values())


def lees_label(im, vak):
    """De tekst op het schuine gele label boven een prijsvak, zonder spaties: '2ZAKKEN'."""
    import numpy as np
    from PIL import Image

    w, h = vak[2] - vak[0], vak[3] - vak[1]
    stuk = im.crop((vak[0] - int(0.22 * w), vak[1] - int(0.45 * h), vak[0] + int(0.98 * w), vak[1] + int(0.02 * h)))
    s = 400 / stuk.width
    a = np.asarray(stuk.resize((400, int(stuk.height * s))).rotate(-5.2, Image.Resampling.BICUBIC)).astype(int)
    geel = (a[..., 0] > 225) & (a[..., 1] > 200) & (a[..., 2] < 110)
    vlekken = _vlekken(geel, 1500)
    if not vlekken:
        return ""
    vlek = max(vlekken, key=len)
    (y0, x0), (y1, x1) = vlek.min(0), vlek.max(0) + 1
    zwart = a[y0:y1, x0:x1].max(2) < 120
    m, hoog = np.zeros_like(zwart), y1 - y0
    for v in _vlekken(zwart, 12):  # alleen letters: niet de rand van het label en niet het stempel '10% extra korting'
        (r0, k0), (r1, k1) = v.min(0), v.max(0) + 1
        if 0.25 * hoog < r1 - r0 < 0.75 * hoog and k1 - k0 < 0.2 * (x1 - x0) and r0 > 1 and r1 < hoog - 1:
            m[v[:, 0], v[:, 1]] = True
    kol = np.nonzero(m.any(0))[0]
    if not len(kol):
        return ""
    m = np.pad(np.repeat(np.repeat(m[:, kol[0]:kol[-1] + 1], 2, 0), 2, 1), 24)
    return re.sub(r"[^A-Z0-9/\-]", "", "".join(t[0] for r in tesseract(m, "7") for t in r).upper())


def _dikte(m, woord):
    """Hoe dik zijn de letters van een woord? Vet of gewoon: oppervlak gedeeld door omtrek."""
    s = m[woord[2]:woord[4], woord[1]:woord[3]]
    omtrek = (s[1:] != s[:-1]).sum() + (s[:, 1:] != s[:, :-1]).sum()
    return 2 * s.sum() / omtrek if omtrek else 0


def kijk(im):
    """Een paginaplaatje -> (prijsvakken [{vak, prijs, label}], regels [{woorden, vak, dik}])."""
    import numpy as np

    a = np.asarray(im)
    vakken = [{"vak": v, "prijs": lees_prijs(a, v), "label": lees_label(im, v)} for v in prijsvakken(a)]
    regels = []
    for m in (a.min(2) > 185, a.max(2) < 90):  # witte en zwarte letters
        for r in tesseract(m):
            vak = min(w[1] for w in r), min(w[2] for w in r), max(w[3] for w in r), max(w[4] for w in r)
            rand = m[max(vak[1] - 5, 0):max(vak[1] - 2, 1), vak[0]:vak[2]], m[vak[3] + 2:vak[3] + 5, vak[0]:vak[2]]
            if np.mean(np.concatenate(rand)) > 0.5:  # de letters zijn hier juist de gaten in het masker
                continue
            regels.append({"woorden": [w[0] for w in r], "vak": vak, "dik": [_dikte(m, w) for w in r]})
    return vakken, regels


# ---------- de tekst van de folder ----------

def _plat(s):
    return re.sub(r"[^a-z0-9]", "", norm(s))


def tekstlabels(tekst):
    """Alle labels in de tekst. Vaak valt het eind eraf ('P E R SC H A A' + 'L'): dan maken we het af als dat maar op
    een manier kan."""
    uit = Counter()
    for r in (re.sub(r"\s", "", r) for r in tekst.split("\n")):
        if LABEL.fullmatch(r):
            uit[r] += 1
        elif re.fullmatch(r"\d+(/\d+)?G(RA?)?", r):
            uit[re.match(r"[\d/]+", r)[0] + "GRAM"] += 1
        elif m := re.fullmatch(r"(Z?AK|PAK)(\d+)(STUKS?|GR?A?M?)", r):
            uit[f"{'PAK' if m[1] == 'PAK' else 'ZAK'}{m[2]}{'STUKS' if m[3][0] == 'S' else 'GRAM'}"] += 1
        elif m := re.fullmatch(r"(PER|\d+(?:X*L)?)?([A-Z]{3,})", r):
            woorden = PER.split("|") if m[1] == "PER" else MEERVOUD if m[1] else ["HEELBROOD", "HALFBROOD", "LITERFLES", "XXLFLES"]
            af = [w for w in woorden if w.startswith(m[2])]
            if len(af) == 1:
                uit[(m[1] or "") + af[0]] += 1
    return uit


def kies_label(gelezen, labels, tekst=""):
    """Het label uit de tekst dat bij het gelezen label hoort. Tesseract ziet een 2 soms als Z: dan beslist de tekst."""
    if gelezen in labels:
        return gelezen
    m = LABEL.fullmatch(gelezen)
    if m and m[6] == "GRAM" and all(re.search(rf"\b{g} gram", tekst) for g in m[5].split("/")):
        return gelezen  # de inhoud staat bij het product zelf
    r = sorted(((difflib.SequenceMatcher(None, gelezen, k, autojunk=False).ratio(), k) for k in labels), reverse=True)
    if gelezen and r and r[0][0] >= 0.7 and (len(r) == 1 or r[0][0] - r[1][0] > 0.05):
        cijfers = re.sub(r"\D", "", gelezen)
        if not cijfers or cijfers in re.sub(r"\D", "", r[0][1]):
            return r[0][1]
    return None


def tekstprijzen(tekst):
    """De bedragen op een pagina staan als losse getallen in de tekst: euro's en centen elk op een regel."""
    regels = [r.strip() for r in tekst.split("\n")]
    vast = [p for r in regels if re.fullmatch(r"\d{3}( \d{3})*", r) for p in r.split()]  # '099 099': euro's en centen aan elkaar
    return (Counter([r for r in regels if re.fullmatch(r"\d{1,2}", r)] + [p[0] for p in vast]),
            Counter([r for r in regels if re.fullmatch(r"\d\d", r)] + [p[1:] for p in vast]))


def tekstgroepen(tekst):
    """De productteksten: regels die in de folder bij elkaar staan."""
    out = []
    for deel in re.split(r"\n\s*\n", tekst):
        regels = [clean(r) for r in deel.split("\n")]
        regels = [r for r in regels if re.search(r"[a-zà-ÿ]{3}|^[A-Z][a-zà-ÿ’']{2}", r) and not GEEN_PRODUCT.search(r) or re.fullmatch(r"OP=OP!|[\d/.-]+ (gram|ml)|bak \d+.*", r)]
        if regels:
            out.append(regels)
    return out


def _lijkt(t, regel):
    a, b = _plat(t), _plat(" ".join(regel["woorden"]))
    if len(b) >= 8 and b in a:  # één regel in de tekst kan in de folder op twee regels staan
        return max(0.8, len(b) / len(a))
    return difflib.SequenceMatcher(None, a, b, autojunk=False).ratio()


def blokken(tekst, regels):
    """Productteksten met hun plek op de pagina: [{naam, oms, vak}]. De plek komt uit het plaatje, de spelling uit de tekst."""
    groepen = tekstgroepen(tekst)
    alle = [(g, i) for g in range(len(groepen)) for i in range(len(groepen[g]))]
    keer = Counter(groepen[g][i] for g, i in alle)
    kans = sorted(((_lijkt(groepen[g][i], r), -k, (g, i)) for g, i in alle for k, r in enumerate(regels)), reverse=True)
    plek, bezet = {}, set()
    for s, k, t in kans:
        if s > 0.75 and t not in plek and -k not in bezet:
            plek[t] = -k
            bezet.add(-k)
    for (g, i), k in plek.items():  # 'broccoli-' + 'of bloemkool' staat in de tekst als 'broccoliof bloemkool'
        eind = regels[k]["woorden"][-1]
        if re.fullmatch(r"\w{3,}-", eind):
            groepen[g][i] = re.sub(rf"\b({re.escape(eind[:-1])})(of|en)\b", r"\1- \2", groepen[g][i])
            keer[groepen[g][i]] = 1
    rij = [{"stukken": [(groepen[g][i], regels[k])], "vak": regels[k]["vak"], "van": (g, i),
            "h": regels[k]["vak"][3] - regels[k]["vak"][1]} for (g, i), k in plek.items()]
    for g, i in alle:  # niet teruggevonden: dan hoort de regel bij zijn buurman in de tekst
        if (g, i) not in plek:
            for r in rij:
                if r["van"] in ((g, i - 1), (g, i + 1)) and keer[r["stukken"][0][0]] == keer[groepen[g][i]] == 1:
                    x0, y0, x1, y1 = r["vak"]
                    regel = int(1.4 * (y1 - y0))
                    r["stukken"].insert(len(r["stukken"]) if r["van"][1] < i else 0, (groepen[g][i], None))
                    r["vak"] = (x0, y0, x1, y1 + regel) if r["van"][1] < i else (x0, y0 - regel, x1, y1)
                    break
    samen = []
    for r in sorted(rij, key=lambda r: r["vak"][1]):  # regels onder elkaar met dezelfde kantlijn horen bij elkaar
        x0, y0, x1, y1 = r["vak"]
        t, regel = next(q for q in r["stukken"] if q[1])
        begin = _plat(t)[:3] in _plat(" ".join(regel["woorden"]))[:5]  # anders is het eerste woord niet gezien
        for b in samen:
            v = b["vak"]
            logo = re.match(r"[a-z]", b["stukken"][0][0]) and 0 < v[0] - x0 < 200  # 'salades' met het merk als plaatje ervoor
            if (abs(v[0] - x0) < 14 or logo or not begin and 0 < x0 - v[0] < 160 or not b["begin"] and 0 < v[0] - x0 < 160) \
                    and -0.4 * r["h"] < y0 - v[3] < 1.1 * r["h"]:
                b["stukken"] += r["stukken"]
                b["vak"] = (min(v[0], x0), v[1], max(v[2], x1), y1)
                break
        else:
            samen.append({"stukken": r["stukken"], "vak": r["vak"], "begin": begin})
    for b in samen:
        b["naam"], b["oms"] = _naam(b["stukken"])
    kwijt = [groepen[g][i] for g, i in alle if (g, i) not in plek]
    dik = sorted(max(r["dik"]) for b in samen for _, r in b["stukken"][:1] if r)
    for b in samen:  # 'spray of mousse' zonder 'Wella' erboven: de naam is niet teruggevonden
        kop = b["stukken"][0][1]
        dun = bool(kop) and max(kop["dik"]) < 0.75 * dik[len(dik) // 2]
        b["half"] = bool(re.match(r"[a-z]", b["naam"])) and (dun or any(re.match(r"[A-Z]", t) for t in kwijt))
    return [b for b in samen if re.search(r"[A-Za-zÀ-ÿ]{2}", b["naam"])]


def _naam(stukken):
    """Vet is de naam, de rest de omschrijving. Is er geen verschil te zien, dan begint de omschrijving bij de inhoud."""
    dik = sorted(d for _, r in stukken if r for w, d in zip(r["woorden"], r["dik"]) if len(w) > 3)
    grens = None
    if len(dik) > 1:
        i = max(range(1, len(dik)), key=lambda i: dik[i] / max(dik[i - 1], 0.1))
        if dik[i] / max(dik[i - 1], 0.1) > 1.15 and dik[-1] / max(dik[0], 0.1) > 1.3:
            grens = (dik[i] + dik[i - 1]) / 2
    naam, oms = [], []
    for t, r in stukken:
        if oms or not grens:
            (oms if oms else naam).append(t)
            continue
        if not r:
            naam.append(t)
            continue
        vet = 0
        for w, d in zip(r["woorden"], r["dik"]):
            if d < grens and len(w) > 3:
                break
            vet += 1
        w = t.split()
        if vet < len(r["woorden"]):
            while vet and r["dik"][vet - 1] < grens:  # korte woorden vallen niet op
                vet -= 1
            naam += [" ".join(w[:vet])] if vet else []
            oms.append(" ".join(w[vet:]))
        else:
            naam.append(t)
    naam, oms = " ".join(naam), " ".join(oms)
    if m := OMSCHRIJVING.search(naam):
        naam, oms = naam[:m.start()], f"{naam[m.start():]} {oms}"
    return clean(naam.replace("*", "")).strip(" ,."), clean(re.sub(r",?\s*OP=OP!?|\*", "", oms)).strip(" ,.")


# ---------- producten bij prijzen ----------

def _soort(label):
    """Welke verpakking zegt het label? None als het niets zegt ('PER STUK', '500 GRAM')."""
    m = LABEL.fullmatch(label)
    return SOORT.get(m[1] or MEERVOUD.get(m[4] or "") or m[8] or ("NET" if m[7] else "") or next((s for s in ("FLES", "PAK", "ZAK") if re.fullmatch(rf"(X+L|LITER){s}", label)), ""))


def past(label, oms):
    """Zegt het label iets anders dan de tekst? 'PER ZAK' hoort niet bij 'fles 750 ml'."""
    soort, genoemd = _soort(label), {(m[1] or m[2]).lower() for m in VERPAKKING.finditer(oms)}
    return not soort or not genoemd or soort in genoemd or (soort == "pak" and "literpak" in genoemd) or (soort == "fles" and "flacon" in genoemd)


def _afstand(b, v):
    """Ruimte tussen tekst en prijsvak (met het label erboven). None: de tekst begint rechts van het vak, dat kan niet."""
    x0, y0, x1, y1 = v
    y0 -= int(0.35 * (y1 - y0))
    if b[0] > x1:
        return None
    return int(max(x0 - b[2], 0) + max(y0 - b[3], b[1] - y1, 0))


def verdeel(blok, vakken, verboden=None):
    """Beste verdeling: zo veel mogelijk paren, dan de kleinste totale afstand -> (paren, som, ((vak, blok), ...))."""
    beste = {0: (0, 0.0, ())}
    for i, v in enumerate(vakken):
        nieuw = dict(beste)
        for bezet, (n, som, paren) in beste.items():
            for j, b in enumerate(blok):
                if bezet >> j & 1 or (i, j) == verboden or not past(v["label"], b["oms"]):
                    continue
                d = _afstand(b["vak"], v["vak"])
                if d is None or d > VER:
                    continue
                k = bezet | 1 << j
                if k not in nieuw or (-n - 1, som + d) < (-nieuw[k][0], nieuw[k][1]):
                    nieuw[k] = (n + 1, som + d, paren + ((i, j),))
        beste = nieuw
    return min(beste.values(), key=lambda t: (-t[0], t[1]))


def actie(label, prijs, oms):
    """Label en prijs -> (actietekst, prijs per stuk, inhoud)."""
    m = LABEL.fullmatch(label)
    if m[4]:
        n = int(m[2])
        los = m[4] == "STUKS" and re.search(rf"\b{n} stuks\b", oms)
        if not 2 <= n <= 12:
            raise ValueError(f"onduidelijk aantal in {label}")
        return ("Actieprijs", prijs, oms) if los else (f"{n} voor {eur(prijs)}", prijs / n, oms)
    maat = None
    if m[5]:
        maat = f"{m[5]} {m[6].lower()}"
    elif m[7]:
        maat = f"net {m[7]} kilo"
    elif m[8]:
        maat = f"{m[8].lower()} {m[9]} {'gram' if label.endswith('GRAM') else 'stuks'}"
    elif m[11]:
        maat = f"{m[11]}-pack"
    elif label in ("HEELBROOD", "HALFBROOD"):
        maat = f"{label[:4].lower()} brood"
    elif label == "LITERFLES":
        maat = "literfles"
    if maat and not re.search(re.escape(re.search(r"\d+|\w+$", maat)[0]), oms):
        oms = f"{oms}, {maat}" if oms else maat
    elif not oms and m[1]:
        oms = f"per {m[1].lower()}"
    return "Actieprijs", prijs, oms


def pagina(nr, tekst, vakken, regels):
    """Eén pagina -> ([{naam, oms, d, p, dag, vak, blok}], [wat er mis ging], [blokken zonder vak], aantal blokken).
    Een vak zonder product staat er ook tussen, met 'leeg': het product kan op de pagina ernaast staan."""
    euros, centen = tekstprijzen(tekst)
    labels, goed, mis = tekstlabels(tekst), [], []
    gekozen = [kies_label(v["label"], labels, tekst) for v in vakken]
    over = labels - Counter(gekozen)
    if gekozen.count(None) == 1 and sum(labels.values()) == len(vakken) and sum(over.values()) == 1 and not vakken[gekozen.index(None)]["label"]:
        gekozen[gekozen.index(None)] = next(iter(over))  # één label niet gelezen, en in de tekst is er precies één over
    for v, label in zip(vakken, gekozen):
        if v["prijs"] is None:
            mis.append(f"pagina {nr}: prijs niet te lezen")
        elif not euros[str(int(v["prijs"]))] or not centen[f"{v['prijs']:.2f}"[-2:]]:
            mis.append(f"pagina {nr}: {v['prijs']:.2f} staat niet in de tekst")
        elif not label:
            mis.append(f"pagina {nr}: label {v['label']!r} bij {v['prijs']:.2f} staat niet in de tekst")
        else:
            goed.append({**v, "label": label})
            continue
        goed.append({**v, "label": label or "PERSTUK", "weg": True})  # houdt wel zijn product bezet
    blok = blokken(tekst, regels)
    n, som, paren = verdeel(blok, goed)
    wie, twijfel = dict(paren), set()
    for i, j in paren:
        n2, som2, _ = verdeel(blok, goed, (i, j))
        if n2 == n and som2 - som < 60:
            twijfel.add(i)
    leeg = [i for i in range(len(goed)) if i not in wie]
    los = [j for j in range(len(blok)) if j not in wie.values()]
    if len(leeg) == len(los) == 1 and past(goed[leeg[0]]["label"], blok[los[0]]["oms"]) and blok[los[0]]["vak"][0] < goed[leeg[0]]["vak"][2]:
        wie[leeg[0]] = los[0]  # een grote foto ertussen: er blijft precies een tekst en een prijs over
    else:
        while leeg:  # hoort een product misschien bij een vak zonder product? Dan is zijn eigen vak ook onzeker
            e = goed[leeg.pop()]
            for i, j in wie.items():
                d = _afstand(blok[j]["vak"], e["vak"])
                if i not in twijfel and d is not None and d < 300 and past(e["label"], blok[j]["oms"]):
                    twijfel.add(i)
                    leeg.append(i)
    out = []
    for i, v in enumerate(goed):
        if i not in wie:
            out.append({"naam": "", "vak": v["vak"], "blok": v["vak"], "dag": None, "leeg": v})
            continue
        b = blok[wie[i]]
        o = {"naam": b["naam"], "vak": v["vak"], "blok": b["vak"], "dag": None}
        out.append(o)
        if v.get("weg"):
            continue
        if b["half"]:
            mis.append(f"pagina {nr}: naam niet compleet: {b['naam']}")
            continue
        if i in twijfel:
            mis.append(f"pagina {nr}: twijfel over {b['naam']} bij {v['prijs']:.2f}")
            continue
        try:
            o["d"], o["p"], o["oms"] = actie(v["label"], v["prijs"], b["oms"])
        except ValueError as e:
            mis.append(f"pagina {nr}: {b['naam']}: {e}")
    return out, mis, [b for j, b in enumerate(blok) if j not in wie.values()], len(blok)


def dagen(regels, out):
    """Zet 'dag' bij het product waar een ballon 'vanaf dinsdag' bij hoort."""
    for r in regels:  # 'Verkrijgbaar vanaf dinsdag!' staat los bij het product
        zin = norm(" ".join(r["woorden"]))
        dag = next((i for i, d in enumerate(DAGEN) if d in zin), None)
        if dag is None or "geldig" in zin or not out:
            continue
        heel = [(min(a, e), min(b, f), max(c, g), max(d, h)) for (a, b, c, d), (e, f, g, h) in ((o["blok"], o["vak"]) for o in out)]
        onder = [(_ruimte(r["vak"], v) + (100 if v[2] < r["vak"][0] or v[0] > r["vak"][2] else 0), i)
                 for i, v in enumerate(heel) if v[3] > r["vak"][1]]  # het pijltje wijst naar beneden
        if onder:
            out[min(onder)[1]]["dag"] = dag


def buren(paren):
    """Een product kan over de vouw lopen of ver van zijn prijs staan. Kloppen de aantallen op twee pagina's naast elkaar
    precies en past er bij een vak zonder product maar één tekst op dezelfde hoogte, dan horen die bij elkaar."""
    leeg = [(nr, o) for nr, (out, _, _, _) in paren for o in out if "leeg" in o]
    los = [(nr, b) for nr, (_, _, over, _) in paren for b in over]
    if sum(len(p[1][0]) for p in paren) == sum(p[1][3] for p in paren):
        def kan(nr, o, mr, b):
            x = (nr - mr) * BREED
            v = o["vak"][0] + x, o["vak"][1], o["vak"][2] + x, o["vak"][3]
            hoogte = max(v[1] - b["vak"][3], b["vak"][1] - v[3], 0)
            return b["vak"][0] < v[0] and v[0] - b["vak"][2] < 650 and hoogte < 60 and past(o["leeg"]["label"], b["oms"]) and not b["half"]

        mag = [(i, j) for i, (nr, o) in enumerate(leeg) for j, (mr, b) in enumerate(los) if kan(nr, o, mr, b)]
        for i, j in mag:
            v, b = leeg[i][1]["leeg"], los[j][1]
            if not v.get("weg") and sum(p[0] == i for p in mag) == sum(p[1] == j for p in mag) == 1:
                try:
                    d, p, oms = actie(v["label"], v["prijs"], b["oms"])
                except ValueError:
                    continue
                leeg[i][1].update(naam=b["naam"], d=d, p=p, oms=oms)
                if leeg[i][0] == los[j][0]:
                    leeg[i][1]["blok"] = b["vak"]
    return [f"pagina {nr}: geen product bij {o['leeg']['label']} {o['leeg']['prijs'] or 0:.2f}" for nr, o in leeg if "d" not in o]


def _ruimte(a, b):
    return max(a[0] - b[2], b[0] - a[2], 0) + max(a[1] - b[3], b[1] - a[3], 0)


def _zelfde(a, b):
    """Dezelfde actie, ook als er een komma anders staat of 'alle varianten bijv.' een ander voorbeeld noemt."""
    def kern(o):
        return o["n"], o["d"], o.get("p"), _plat(re.sub(r"bijv\.[^,]*", "", o.get("f") or ""))
    return kern(a) == kern(b)


def acties(paginas):
    """paginas: [(nummer, tekst, prijsvakken, regels)] -> acties voor offers.json."""
    datum = next((t for _, t, _, _ in paginas if "geldig van" in t), "")
    a, b = looptijd(re.sub(r"\s+", " ", datum))
    out, mis = [], []
    gelezen = [(nr, pagina(nr, tekst, vakken, regels)) for nr, tekst, vakken, regels in paginas if "kratten" not in tekst]
    for _, paar in groupby(gelezen, key=lambda g: g[0] // 2):  # 2 en 3 liggen naast elkaar, 4 en 5, enzovoort
        paar = list(paar)
        mis += [m for _, g in paar for m in g[1]] + buren(paar)
        for nr, p in paar:
            dagen(next(r for n, _, _, r in paginas if n == nr), p[0])
        for g in (g for _, p in paar for g in p[0] if "d" in g):
            g["naam"] = g["naam"][0].upper() + g["naam"][1:]
            k = norm(g["naam"])
            if SPULLEN.search(k.replace("airfryer mix", "")):
                continue
            van = a if g["dag"] is None else next(a + dt.timedelta(i) for i in range(7) if (a + dt.timedelta(i)).weekday() == g["dag"])
            c = "drogist" if DROGIST.search(k) else "huishouden" if HUIS.search(k) else "dranken" if DRANK.search(norm(f"{k} {g['oms']}")) else classify(g["naam"])
            o = offer("Nettorama", g["naam"], g["oms"], g["d"], van.isoformat(), b.isoformat(), c, g["p"])
            if not any(_zelfde(q, o) for q in out):
                out.append(o)
    print(f"  Nettorama {a} t/m {b}: {len(out)} acties, {len(mis)} vakken weggelaten")
    for m in mis:
        print(f"    {m}")
    if len(mis) > 5 and len(mis) > 0.3 * (len(out) + len(mis)):
        raise ValueError(f"opmaak van de folder veranderd? {len(mis)} vakken niet te lezen")
    return out


def _pagina_halen(p):
    from PIL import Image

    url = PUBLITAS + p["images"]["at2000"]
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=60) as r:
        im = Image.open(io.BytesIO(r.read())).convert("RGB")
    return (p["number"], p["text"], *kijk(im))


def _folder(url):
    spreads = get_json(f"{url}/spreads.json")
    with ThreadPoolExecutor(4) as pool:
        return acties(list(pool.map(_pagina_halen, [p for s in spreads for p in s["pages"]])))


def fetch():
    """De folder van de website, en de nieuwste bij Publitas: rond een wissel gelden er twee tegelijk."""
    m = re.search(PUBLITAS + r"/[\w-]+/[\w-]+", get(URL))
    if not m:
        raise ValueError("geen folder op nettorama.nl/actiefolder")
    out = _folder(m[0])
    try:
        groep = m[0].rsplit("/", 1)[0]
        nieuw = re.search(re.escape(groep) + r"/[\w-]*folder[\w-]*", get(groep + "/"))
        extra = _folder(nieuw[0]) if nieuw and nieuw[0] != m[0] else []
    except Exception as e:  # noqa: BLE001 - de folder van de website is er al
        print(f"  Nettorama: nieuwste folder overgeslagen: {e}")
        extra = []
    for o in extra:  # loopt een actie door, dan is het er één met een langere looptijd
        q = next((q for q in out if _zelfde(q, o) and o["a"] <= (dt.date.fromisoformat(q["b"]) + dt.timedelta(1)).isoformat()), None)
        if q:
            q["a"], q["b"] = min(q["a"], o["a"]), max(q["b"], o["b"])
        else:
            out.append(o)
    return out
