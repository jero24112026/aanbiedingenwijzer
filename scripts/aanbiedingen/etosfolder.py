"""Etos: de folder zelf (Publitas), als aanvulling op de Etos-acties uit de app van Albert Heijn, waar maar een deel in zit.

Over elke actie ligt een klikbaar vlak met de naam erbij ('Bekijk Oral-B opzetborstels') en vaak ook de actie in de link
('1 + 1 gratis'). De tekst onder het vlak komt uit de pdf. Regel: liever een actie minder dan een verkeerde. Zegt de link
iets anders dan de folder, klopt het voorbeeld niet met de actie, of staat er geen actie bij, dan valt het vlak weg.
De voorbeeldprijs ('bijv. Taft haarspray 6.99') geldt voor één product uit de actie en nemen we dus niet over.
"""
import datetime as dt
import io
import re
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import unquote

from .common import UA, classify, clean, get, get_json, norm, offer, today

PUBLITAS = "https://view.publitas.com/etos"
MAANDEN = ["jan", "feb", "maa", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"]
ALGEMEEN = {"make", "up", "gezichtsverzorging", "baardverzorging", "verzorging", "haarlak", "gespecialiseerde", "huidverzorging"}
KLEIN = {"en", "de", "het", "van", "met", "alle", "of", "voor", "s", "l"}


def periode(tekst: str, jaar: int):
    """'Maandag 28 december 2026 t/m zondag 3 januari 2027' of 'ma 28 t/m do 31 dec' -> (begin, eind) of None."""
    m = re.search(r"\b(\d{1,2})(?: ([a-z]{3})[a-z]*)?(?: \d{4})? t/m (?:[a-z]+ )?(\d{1,2}) ([a-z]{3})[a-z]*(?: (\d{4}))?", tekst.lower())
    if not m or m[4] not in MAANDEN or m[2] and m[2] not in MAANDEN:
        return None
    try:
        b = dt.date(int(m[5] or jaar), MAANDEN.index(m[4]) + 1, int(m[3]))
        maand = MAANDEN.index(m[2] or m[4]) + 1
        a = dt.date(b.year - (maand > b.month), maand, int(m[1]))
    except ValueError:
        return None
    return (a, b) if 0 <= (b - a).days <= 27 else None


def _actie(tekst: str, groot: str, link: str):
    """De tekst van een vlak, de grote letters daarin en de actie uit de link -> (actietekst, prijs, normale prijs)."""
    oud = re.search(r"\b(\d+) stuks (\d+)\.(\d\d)\b(?! ?-)", tekst)
    nieuw = re.search(r"(?<!vanaf )\b(\d+)\. (\d\d)\b(?! per luier)", tekst)  # de voorbeeldprijs: hele euro's en centen los van elkaar
    deel = None  # wat je betaalt als deel van de normale prijs, volgens het voorbeeld
    per = re.search(r"per stuk (\d+)\.(\d\d)", tekst)
    if nieuw and (oud or per):
        was = float(f"{oud[2]}.{oud[3]}") if oud else float(f"{per[1]}.{per[2]}")
        deel = float(f"{nieuw[1]}.{nieuw[2]}") / was if was else None
    if m := re.match(r"(\d)\+(\d)\b", groot):
        d, hoort = f"{m[1]}+{m[2]} gratis", int(m[1]) / (int(m[1]) + int(m[2]))
    elif "2e halve prijs" in link:
        d, hoort = "2e halve prijs", 0.75
    elif (m := re.match(r"(\d\d)%", groot)) and "korting" in tekst:
        d, hoort = f"{m[1]}% korting", 1 - int(m[1]) / 100
        if deel and oud and oud[1] == "2" and abs(deel - (1 - int(m[1]) / 200)) < 0.01:  # '2e artikel 40% korting'
            d, hoort = f"2e {m[1]}% korting", 1 - int(m[1]) / 200
    elif m := re.search(r"(\d+) stuks (\d+)\.(\d\d)?", re.sub(r"(?<=\d)\. (?=\d)", ".", groot)):
        prijs = float(f"{m[2]}.{m[3] or '00'}")
        d = f"{m[1]} voor {prijs:.2f}".replace(".", ",")
        van = re.search(rf"{m[1]} stuks (\d+\.\d\d)(?: - (\d+\.\d\d))?", tekst)
        return d, prijs / int(m[1]), [float(x) / int(m[1]) for x in van.groups() if x] if van else []
    elif m := re.search(r"per stuk (\d+)\.(\d\d)", re.sub(r"(?<=\d)\. (?=\d)", ".", groot)):
        van = re.search(r"per stuk (\d+\.\d\d)(?: - (\d+\.\d\d))?", tekst)  # een adviesprijs is geen normale prijs
        return "Actieprijs", float(f"{m[1]}.{m[2]}"), [float(x) for x in van.groups() if x] if van else []
    else:
        return None
    if deel and abs(deel - hoort) > 0.01:
        return None
    cijfers = re.findall(r"\d+", link)
    if cijfers and cijfers != re.findall(r"\d+", d)[:len(cijfers)]:
        return None
    return d, None, []


def _opschonen(woorden):
    """Handgeschreven kreten staan letter voor letter in de pdf; die gooien we weg."""
    uit, los = [], []
    for w in woorden + [("", 0)]:
        if w[0].isalpha() and len(w[0]) < 3 and len(set(w[0])) == 1 or w[0] in {".", "!", ",", "'"}:
            los.append(w)
            continue
        if len(los) < 4:
            uit += los
        los = []
        uit.append(w)
    return uit[:-1]


def lees_vlak(titel, link, woorden, a, b):
    """woorden: [(tekst, grootte)] in leesvolgorde -> actie of None."""
    naam = clean(re.sub(r"^Bekijk\s+", "", titel or "")).strip(" *")
    if not naam:
        return None
    woorden = _opschonen(woorden)
    tekst = clean(" ".join(t for t, _ in woorden))
    # Het rode vlak: de grootste letters, met 'per stuk' of '4 stuks' dat er vlak voor staat.
    top = max((i for i, (_, g) in enumerate(woorden) if g >= 30), key=lambda i: woorden[i][1], default=None)
    if top is None:
        groot = ""
    else:
        t = woorden[top][0]
        vorig = " ".join(w for w, _ in woorden[max(0, top - 2):top])
        groot = clean(f"{vorig if re.fullmatch(r'[0-9]+[.]', t) else ''} {t} {woorden[top + 1][0] if top + 1 < len(woorden) else ''}")
    rest = tekst.replace(groot, "", 1) if groot and "." in groot else tekst
    r = _actie(rest, groot, link)
    if not r:
        return None
    d, prijs, van = r
    mits = re.search(r"m\.u\.v\. (.+?)(?= bijv\.| \d+\. ?\d\d| \d+ stuks| per stuk| De actieprijs| korting| \d+%| \d\+\d| vanaf| \*|$)", tekst)
    o = offer("Etos", naam, f"m.u.v. {mits[1].rstrip(' .*-')}" if mits and len(mits[1]) < 140 else "", d, a, b,
              c if (c := classify(naam)) in ("baby", "huishouden") and not re.search("gezicht|oral", naam.lower()) else "drogist", prijs, van[0] if len(van) == 1 else None)
    if len(van) == 2 and van[0] > prijs:
        o["r"] = [round(x, 3) for x in van]
    return o


def lees_folder(url: str) -> list[dict]:
    import pdfplumber  # alleen hier nodig

    pdf = re.search(r'"downloadPdfUrl":"([^"]+)"', get(url + "/"))
    jaar = int(url[-4:])
    spreads = get_json(f"{url}/spreads.json")
    geldig = periode(clean(spreads[0]["pages"][0].get("text") or ""), jaar)
    if not pdf or not geldig:
        raise ValueError(f"geen pdf of looptijd bij {url}")
    nrs = [[p["number"] for p in s["pages"]] for s in spreads]
    with ThreadPoolExecutor(4) as pool:
        vlakken = list(pool.map(lambda n: get_json(f"{url}/page/{'-'.join(map(str, n))}/hotspots_data.json?page=1"), nrs))
    vraag = urllib.request.Request(pdf[1].replace("\\u0026", "&"), headers={"User-Agent": UA})
    with urllib.request.urlopen(vraag, timeout=120) as r:
        data = r.read()
    out, mis = [], []
    with pdfplumber.open(io.BytesIO(data)) as doc:
        for n, hs in zip(nrs, vlakken):
            for i, nr in enumerate(n):
                hier = [h for h in hs if h.get("type") == "externalLink" and min(int((h["position"]["left"] + h["position"]["width"] / 2)
                        * len(n)), len(n) - 1) == i and re.search(r"type=P[LD]P", h.get("url") or "")]
                if hier:
                    _pagina(doc.pages[nr - 1], hier, i, len(n), nr, geldig, out, mis)
    print(f"  Etos folder {geldig[0]} t/m {geldig[1]}: {len(out)} acties, {len(mis)} vlakken zonder zekere actie {mis}")
    return out


def _pagina(page, vlakken, i, aantal, nr, geldig, out, mis):
    ws = [((w["x0"] + w["x1"]) / 2 / page.width, (w["top"] + w["bottom"]) / 2 / page.height, w["text"], round(w["size"]))
          for w in page.extract_words(extra_attrs=["size"])]
    delen = []
    for h in vlakken:
        p = h["position"]
        x = p["left"] * aantal - i
        hoort = [w for w in ws if x <= w[0] <= x + p["width"] * aantal and p["top"] <= w[1] <= p["top"] + p["height"]]
        delen.append((h, hoort))
    alles = "".join(w[2] for w in ws).lower()
    if "alléénopetos.nl" in alles:  # voordeelbundels uit de webwinkel
        return
    inloggen = re.search(r"login!?op(jouw)?mijn-?etos", alles)
    eigen = [periode(" ".join(w[2] for w in hoort), geldig[0].year) for _, hoort in delen]
    # 'Superdeals ma 28 t/m do 31 dec' geldt voor de hele pagina, behalve als het in het vlak van één actie staat.
    in_actie = any(e and re.search(r"\d ?\+ ?\d|\d%|stuks|per stuk", " ".join(w[2] for w in hoort)) for e, (_, hoort) in zip(eigen, delen))
    kop = None if in_actie else periode(" ".join(w[2] for w in ws), geldig[0].year)
    for (h, hoort), e in zip(delen, eigen):
        a, b = e or kop or geldig
        link = re.search(r"applicablePromos&prefv\d=([^&]+)", h["url"])
        link = unquote(link[1]) if link else ""
        o = lees_vlak(h.get("title"), link, [w[2:] for w in hoort], a.isoformat(), b.isoformat())
        if not o:
            mis.append(f"p{nr} {(h.get('title') or '?').removeprefix('Bekijk ')[:40]}")
            continue
        if inloggen:
            o["f"] = clean(f"{o['f']}{'. ' if o['f'] else ''}Alleen met Mijn Etos")
        if not any((x["n"], x["d"], x["a"]) == (o["n"], o["d"], o["a"]) for x in out):
            out.append(o)


def _woorden(o):
    return set(norm(o["n"]).split()) - KLEIN


def voeg_samen(app: list[dict], folder: list[dict]) -> list[dict]:
    """Dezelfde actie telt één keer. Heet hij in de app en de folder gelijk, dan blijft die uit de app: die kent de
    normale prijzen. Staan alle merken van de app-actie ook in de folder, dan blijft de folder, want die is vollediger."""
    folder, out = list(folder), []
    for o in app:
        zelfde = [f for f in folder if o["w"] == "Etos" and o["d"].lower() == f["d"].lower() and o["a"] <= f["a"] and f["b"] <= o["b"]]
        gelijk = next((f for f in zelfde if _woorden(f) == _woorden(o)), None)
        merken = _woorden(o) - ALGEMEEN
        if gelijk:
            folder.remove(gelijk)
            o["f"] = o.get("f") or gelijk["f"]
        elif merken and merken <= set().union(*map(_woorden, zelfde)):
            continue
        out.append(o)
    return out + folder


def fetch() -> list[dict]:
    """De folders van deze en volgende week; staat er een nog niet online, dan slaan we die over."""
    out, nu = [], dt.date.fromisoformat(today())
    for dag in (nu, nu + dt.timedelta(7)):
        jaar, week, _ = dag.isocalendar()
        try:
            out += lees_folder(f"{PUBLITAS}/etos-week-{week}-{jaar}")
        except Exception as e:  # noqa: BLE001 - de acties uit de app blijven gewoon staan
            print(f"  Etos folder week {week} overgeslagen: {e}")
    return out
