"""DekaMarkt, volgende week: de folder als pdf (Publitas, dezelfde als op dekamarkt.nl/meer/folder-volgende-week).

De site heeft een pagina /aanbiedingen/volgende-week, maar die is een deel van de week nog leeg terwijl de folder er al
staat. In de folder ligt over elke actie een klikbaar vlak, dus we weten precies welke tekst bij welke actie hoort. In
zo'n vlak herkennen we alles aan lettertype en grootte: naam (BoldItalic), omschrijving (Italic), prijs (grote Bold, de
centen kleiner), het rode label erboven ('2 voor') en de doorgestreepte prijzen (gewoon).

Bij '1+1 gratis' en '25% korting' staat er geen losse prijs maar 'Van € 2.35 tot € 5.09': wat je betaalt mét de actie,
bij 1+1 voor het hele setje. Regel: liever een actie minder dan een verkeerde prijs. Klopt een vlak niet, dan valt het weg.
"""
import datetime as dt
import io
import re
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from .common import UA, bedragen, classify, clean, get, get_json, met_normaal, offer, per_stuk, today, unit_price

PAGINA = "https://www.dekamarkt.nl/meer/folder-volgende-week"
PUBLITAS = "https://view.publitas.com"
MAANDEN = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"]
DRANK = re.compile(r"\b(fles|blik|krat|pak)\b.*\d (cl|liter)\b|\d+-pack.*\bblik\b|harddrink")
MERK = {"drogist": r"aquafresh", "huishouden": r"\b(finish|vanish|dettol)\b", "boodschappen": r"\bsaus\b"}  # hier zegt de tekst zelf niets over de soort
STICKER = re.compile(r"tot|korting|gratis|\d+%", re.I)


def jaar_van(week: int, nu: dt.date) -> int:
    """Het jaar waarin deze week het dichtst bij vandaag ligt: de folder van week 1 staat er al in december."""
    def afstand(jaar):
        try:
            return abs((dt.date.fromisocalendar(jaar, week, 4) - nu).days)
        except ValueError:  # week 53 bestaat niet elk jaar
            return 9999
    return min((nu.year - 1, nu.year, nu.year + 1), key=afstand)


def looptijd(tekst: str, week: int, jaar: int):
    """'DI 29 DEC t/m MA 4 JAN 2027' of 'DI 22 T/M MA 28 DECEMBER 2026' op de voorpagina -> (begin, eind)."""
    midden = dt.date.fromisocalendar(jaar, week, 4)  # alleen dagen rond die week, geen andere datums op de pagina
    tekst = tekst.lower()
    dagen = set()
    for d, m in re.findall(r"\b(\d{1,2})\s+(jan|feb|mrt|maa|apr|mei|jun|jul|aug|sep|okt|nov|dec)", tekst):
        maand = MAANDEN.index(m.replace("maa", "mrt")) + 1
        for j in (jaar, jaar + 1):
            try:
                dagen.add(dt.date(j, maand, int(d)))
            except ValueError:
                pass
    dagen = {d for d in dagen if abs((d - midden).days) < 14}
    if len(dagen) == 1 and (m := re.search(r"\b(\d{1,2})\s+t/m\b", tekst)):  # de maand staat alleen bij het eind
        eind = min(dagen)
        dagen |= {d for d in (eind - dt.timedelta(i) for i in range(1, 14)) if d.day == int(m[1])}
    if not dagen or not 2 <= (max(dagen) - min(dagen)).days <= 13:
        raise ValueError(f"looptijd van de folder van week {week} niet gevonden")
    return min(dagen), max(dagen)


def vlak(woorden):
    """De woorden in een vlak [(tekst, lettertype, grootte)] -> naam, omschrijving, label, prijs, van, actie, elders."""
    r = {"naam": [], "oms": [], "label": [], "van": []}
    klein = min((g for _, s, g in woorden if s == "Italic"), default=9)
    plak, prijs, centen = "", [], []
    groot = max((g for t, s, g in woorden if s == "Bold" and re.fullmatch(r"\d+\.", t)), default=0)
    for t, stijl, g in woorden:
        if stijl == "BoldItalic" and (g > 1.9 * klein or STICKER.fullmatch(t)):
            plak += t
        elif stijl == "BoldItalic":
            (r["oms"] if t.lower() == "bijv." else r["naam"]).append(t)
        elif stijl == "Italic":
            r["oms"].append(t)
        elif stijl == "" and re.fullmatch(r"\d+\.\d\d", t):
            r["van"].append(float(t))
        elif stijl == "Bold" and groot:
            if g == groot and re.fullmatch(r"\d+\.", t):
                prijs.append(t)
            elif 0.5 * groot < g < 0.7 * groot and re.fullmatch(r"\d\d", t):
                centen.append(t)
            elif 0.2 * groot < g < 0.4 * groot:
                r["label"].append(t)
        elif stijl == "Bold" and g > klein and re.fullmatch(r"\d+\.\d\d", t):
            r["bijv"] = float(t)  # de prijs van het voorbeeld
    r = {k: " ".join(v) if k in ("naam", "oms", "label") else v for k, v in r.items()}
    r["prijs"] = float(prijs[0] + centen[0]) if len(prijs) == len(centen) == 1 else None
    r["elders"] = any(t.lower() == "elders" for t, _, _ in woorden)
    if m := re.search(r"(\d)\+(\d)", plak):
        r["actie"] = f"{m[1]}+{m[2]} gratis"
    elif m := re.search(r"(\d\d)%", plak):
        r["actie"] = f"{m[1]}% korting"
    return r


def _soort(naam, oms):
    for c, merk in MERK.items():
        if re.search(merk, naam.lower()):
            return c
    if DRANK.search(oms.lower()) and not re.search(r"arla|melk|frituur", naam.lower()):
        return "dranken"
    return classify(f"{naam} {oms}")


def actie(v, a, b):
    """Een gelezen vlak -> actie voor offers.json, of None als het niet zeker is."""
    naam, oms = clean(v["naam"]).rstrip("*"), clean(v["oms"])
    if not naam or v["elders"]:  # 'elders 29.99' staat alleen bij spullen
        return None
    if len(re.findall(r"\b[a-z]\b", naam)) > 5:  # 'r e c h t s t r e e k s': sierletters, geen naam
        return None
    c = _soort(naam, oms)
    if v["prijs"]:
        label = v["label"].lower()
        if label == "vanaf":  # de prijs verschilt per product
            return offer("Dekamarkt", naam, oms, "Actieprijs", a, b, c)
        if m := re.match(r"(\d+) voor\b", label):  # soms staat er nog een los woord van de buren achter
            d = f"{m[1]} voor {v['prijs']:.2f}".replace(".", ",")
        elif label:
            d = "Actieprijs"
            oms = oms if re.fullmatch(r"per (stuk|fles|pak|krat)", label) and oms else clean(f"{label}. {oms}")
        else:
            return None
        if v["van"] and min(v["van"]) <= v["prijs"]:
            return None
        o = offer("Dekamarkt", naam, oms, d, a, b, c, unit_price(d, None, v["prijs"]))
        return met_normaal(o, [(per_stuk(d, w), None) for w in v["van"]])
    d = v.get("actie")
    betaald = re.search(r"Van € ?(\d+\.\d\d) tot € ?(\d+\.\d\d)", oms)
    bedrag = bedragen(" ".join(betaald.groups())) if betaald else [v["bijv"]] if v.get("bijv") else []
    if not d or not bedrag:
        return None
    if m := re.match(r"(\d)\+(\d)", d):
        normaal = [w / int(m[1]) for w in bedrag]
    else:
        normaal = [w / (1 - int(d[:2]) / 100) for w in bedrag]
    oms = clean(re.sub(r"Van € ?[\d.]+ tot € ?\d+\.\d\d\.?", "", oms)).replace("Bijv.", "bijv.")
    return met_normaal(offer("Dekamarkt", naam, oms, d, a, b, c), [(n, None) for n in normaal])


def _woorden(page):
    page = page.dedupe_chars(tolerance=1.5)
    return [((w["x0"] + w["x1"]) / 2 / page.width, (w["top"] + w["bottom"]) / 2 / page.height, w["text"],
             w["fontname"].split("+")[-1].replace("Geomanist", "").lstrip("-"), round(w["size"]))
            for w in page.extract_words(extra_attrs=["fontname", "size"])]


def lees(url: str):
    """Alle acties uit één folder."""
    import pdfplumber  # alleen hier nodig

    m = re.search(r"week[_-](\d+)(?:[_-](\d{4}))?", url)
    week = int(m[1])
    jaar = int(m[2] or jaar_van(week, dt.date.fromisoformat(today())))
    m = re.search(r'"downloadPdfUrl":"(https://view\.publitas\.com/[^"?]+\.pdf)', get(url + "/"))
    if not m:
        raise ValueError(f"geen pdf bij {url}")
    spreads = get_json(f"{url}/spreads.json")
    a, b = looptijd(spreads[0]["pages"][0].get("text") or "", week, jaar)
    nrs = [[p["number"] for p in s["pages"]] for s in spreads]
    with ThreadPoolExecutor(4) as pool:
        vlakken = list(pool.map(
            lambda n: get_json(f"{url}/page/{'-'.join(map(str, n))}/hotspots_data.json?page=1"), nrs))
    with urllib.request.urlopen(urllib.request.Request(m[1], headers={"User-Agent": UA}), timeout=120) as r:
        pdf = r.read()
    seen, out, mis = set(), [], []
    with pdfplumber.open(io.BytesIO(pdf)) as doc:
        for n, hs in zip(nrs, vlakken):
            woorden = [_woorden(doc.pages[i - 1]) for i in n]
            for h in hs:
                if "/aanbiedingen/" not in (h.get("url") or ""):
                    continue
                q = h["position"]
                links, breed = q["left"] * len(n), q["width"] * len(n)
                i = min(int(links + breed / 2), len(n) - 1)
                links -= i
                v = vlak([(t, s, g) for x, y, t, s, g in woorden[i]
                          if links <= x <= links + breed and q["top"] <= y <= q["top"] + q["height"]])
                o = actie(v, a.isoformat(), b.isoformat())
                if not o:
                    if not v["elders"]:
                        mis.append(f"p{n[i]} {h['url'].rsplit('/', 2)[1]}")
                elif (o["n"].lower(), o["d"], o.get("p")) not in seen:  # de achterpagina herhaalt acties
                    seen.add((o["n"].lower(), o["d"], o.get("p")))
                    out.append(o)
    print(f"  Dekamarkt folder {a} t/m {b}: {len(out)} acties, {len(mis)} vlakken weggelaten {mis}")
    if len(mis) > 5 and len(mis) > 0.3 * (len(out) + len(mis)):
        raise ValueError(f"opmaak van de folder veranderd? {len(mis)} vlakken niet te lezen")
    return out


def volgende_week():
    """De acties uit de folder van volgende week; leeg als die er nog niet is of al loopt."""
    m = re.search(r"folder\.dekamarkt\.nl/([\w-]*week[\w-]*)", get(PAGINA))
    out = lees(f"{PUBLITAS}/dekamarkt/{m[1]}") if m else []
    return [o for o in out if o["a"] > today()]
