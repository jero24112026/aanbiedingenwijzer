"""Gedeelde hulpfuncties voor de ophalers: HTTP, prijzen, datums en categorieën."""
from __future__ import annotations

import datetime as dt
import gzip
import json
import re
import time
import unicodedata
import urllib.request
import zlib

try:
    import brotli  # plus.nl stuurt altijd brotli terug
except ImportError:  # pragma: no cover
    brotli = None
from zoneinfo import ZoneInfo

TZ = ZoneInfo("Europe/Amsterdam")
UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")


def today() -> str:
    return dt.datetime.now(TZ).date().isoformat()


def get(url: str, *, data: bytes | None = None, headers: dict | None = None,
        tries: int = 3, timeout: int = 30) -> str:
    """Haalt een URL op als tekst, met een paar nieuwe pogingen bij fouten."""
    h = {
        "User-Agent": UA,
        "Accept": "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
        "Accept-Language": "nl-NL,nl;q=0.9,en;q=0.5",
        "Accept-Encoding": "gzip, deflate, br" if brotli else "gzip, deflate",
    }
    h.update(headers or {})
    last: Exception | None = None
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, data=data, headers=h,
                                         method="POST" if data is not None else "GET")
            with urllib.request.urlopen(req, timeout=timeout) as r:
                body = r.read()
                enc = r.headers.get("Content-Encoding", "")
                if enc == "gzip" or body[:2] == b"\x1f\x8b":
                    body = gzip.decompress(body)
                elif enc == "br" and brotli:
                    body = brotli.decompress(body)
                elif enc == "deflate":
                    body = zlib.decompress(body)
                return body.decode(r.headers.get_content_charset() or "utf-8", "replace")
        except Exception as e:  # noqa: BLE001 - netwerkfouten zijn divers
            last = e
            time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"{url}: {last}")


def get_json(url: str, **kw):
    text = get(url, **kw)
    try:
        return json.loads(text)
    except ValueError:
        raise ValueError(f"{url} gaf geen JSON terug: {text[:200]!r}") from None


# ---------- Nuxt (__NUXT_DATA__) ----------

def nuxt_data(html: str):
    """Zet de 'devalue'-payload van een Nuxt-pagina om in gewone Python-objecten."""
    m = re.search(r'<script[^>]*id="__NUXT_DATA__"[^>]*>(.*?)</script>', html, re.S)
    if not m:
        raise ValueError("geen __NUXT_DATA__ op de pagina")
    arr = json.loads(m.group(1))
    memo: dict[int, object] = {}

    def hyd(i):
        if not isinstance(i, int) or isinstance(i, bool) or i < 0:
            return None
        if i in memo:
            return memo[i]
        v = arr[i]
        if isinstance(v, list):
            if v and isinstance(v[0], str):  # speciale vorm: ["Reactive", i], ["Set", ...], ["Date", "..."]
                kind, rest = v[0], v[1:]
                if kind == "Set":
                    out = [hyd(x) for x in rest]
                elif kind in ("Map", "null"):
                    out = {hyd(rest[j]): hyd(rest[j + 1]) for j in range(0, len(rest) - 1, 2)}
                elif kind == "Date":
                    out = rest[0] if rest else None
                else:
                    out = hyd(rest[0]) if rest else None
            else:
                out = []
                memo[i] = out
                out.extend(hyd(x) for x in v)
        elif isinstance(v, dict):
            out = {}
            memo[i] = out
            for k, x in v.items():
                out[k] = hyd(x)
        else:
            out = v
        memo[i] = out
        return out

    return hyd(0)


# ---------- Next.js RSC (self.__next_f) ----------

def next_flight(html: str) -> str:
    parts = re.findall(r'self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)', html)
    return "".join(json.loads(p) for p in parts)


def json_at(text: str, start: int):
    """Leest één JSON-waarde die op positie `start` in `text` begint."""
    return json.JSONDecoder().raw_decode(text, start)[0]


# ---------- tekst en prijzen ----------

def clean(s) -> str:
    if s is None:
        return ""
    s = re.sub(r"<br\s*/?>", " ", str(s))
    s = re.sub(r"<[^>]+>", "", s)
    return re.sub(r"\s+", " ", s).strip()


def num(s) -> float | None:
    if s is None or s == "":
        return None
    if isinstance(s, (int, float)):
        return float(s) if s else None
    m = re.search(r"\d+(?:[.,]\d+)?", str(s))
    return float(m.group(0).replace(",", ".")) if m else None


def eur(v: float) -> str:
    return f"{v:.2f}".replace(".", ",")


def r3(v):
    return None if v is None else round(v, 3)


def nice_deal(text: str) -> str:
    """Maakt een actietekst eenvormig: '1+1 GRATIS' -> '1+1 gratis', '3 VOOR 4.99' -> '3 voor 4,99'."""
    t = clean(text)
    if not t:
        return ""
    t = re.sub(r"(\d)\s*\+\s*(\d)", r"\1+\2", t)
    t = re.sub(r"(\d)\s+%", r"\1%", t)
    t = t.lower()
    t = re.sub(r"(\d+)[.,](\d{2})\b", r"\1,\2", t)
    t = t.replace("€ ", "€")
    return t[0].upper() + t[1:] if t[0].isalpha() else t


def unit_price(deal: str, was: float | None, now: float | None = None) -> float | None:
    """Prijs per stuk tijdens de actie, afgeleid uit de actietekst."""
    d = deal.lower()
    m = re.search(r"(\d+)\s*voor\s*€?\s*(\d+(?:[.,]\d+)?)", d)
    if m:
        return float(m.group(2).replace(",", ".")) / int(m.group(1))
    if was:
        m = re.search(r"(\d+)\+(\d+)\s*gratis", d)
        if m:
            a, b = int(m.group(1)), int(m.group(2))
            return was * a / (a + b)
        if re.search(r"2e\s*gratis", d):
            return was / 2
        if re.search(r"2e\s*halve", d):
            return was * 0.75
        m = re.search(r"(\d+)\s*%\s*korting", d)
        if m and "2e" not in d:
            return was * (1 - int(m.group(1)) / 100)
        m = re.search(r"(\d+(?:[.,]\d+)?)\s*(?:euro\s*)?korting", d)  # '€2 korting', '1,50 euro korting' of '1,00 korting'
        if m:
            return max(was - float(m.group(1).replace(",", ".")), 0)
    m = re.match(r"voor\s*€?\s*(\d+(?:[.,]\d+)?)$", d)
    if m:
        return float(m.group(1).replace(",", "."))
    return now


def bedragen(s) -> list[float]:
    """Alle bedragen in een tekst: '1.99 - 2.95' -> [1.99, 2.95]."""
    return [float(x.replace(",", ".")) for x in re.findall(r"\d+(?:[.,]\d+)?", str(s or ""))]


VARIABEL = re.compile(r"%|gratis|halve|korting|\b2e\b", re.I)  # de prijs hangt af van het product; anders is hij voor alles gelijk


def met_normaal(o: dict, producten) -> dict:
    """Zet de normale prijs per stuk bij een actie, uit de prijzen die de winkel zelf bij de producten in de actie geeft.

    producten: [(normale prijs, actieprijs of None)]. Kost alles normaal hetzelfde, dan komt die prijs in 'o'.
    Verschilt het, dan zou één prijs niet kloppen: dan komt in 'r' de laagste en de hoogste, en vervalt een actieprijs
    die van het product afhangt. De app toont dan 'vanaf' en rekent met de laagste, dus nooit met te veel voordeel.
    """
    vast = not VARIABEL.search(o["d"]) and o.get("p")
    enkel = vast and not re.match(r"\d", o["d"])
    los = set()
    for normaal, actie in producten:
        if not normaal or normaal <= 0:
            continue
        if enkel and actie and actie > o["p"] + 0.011:
            normaal = normaal * o["p"] / actie  # de winkel rekent hier per kilo, de actie per 500 gram
        los.add(round(normaal + 1e-9, 2))
    if not los:
        return o
    c, laag, hoog = o.pop("c"), min(los), max(los)
    o.pop("o", None)
    if laag == hoog:
        p = o["p"] if vast else r3(unit_price(o["d"], laag))
        if p:
            o["p"] = p
        if not p or laag > p + 0.004:
            o["o"] = laag
    else:
        if not vast:
            o.pop("p", None)
        o["r"] = [laag, hoog]
    o["c"] = c
    return o


def zelfde_maat(o: dict, maten) -> None:
    """Noemt de actie geen inhoud, maar hebben alle producten erin dezelfde, dan komt die erbij."""
    los = {clean(m) for m in maten}
    if not o.get("f") and len(los) == 1 and re.search(r"\d|per stuk", m := los.pop()):
        o["f"] = m


# Spullen tussen de boodschappen: apparaten, kleding, spelletjes en vuurwerk horen niet in een boodschappen-app.
SPULLEN = re.compile(
    r"stofzuiger|steelstof|robotstof|kookplaat|koffiecupmachine|pannenset|(?<!oven & )(?<!oven en )airfryer|teppanyaki|fondueset|fondue set|"
    r"\b999 games\b|\bjenga\b|nintendo|beer pong|karaoke|diffuser|kledingstomer|\bblazer\b|\btafel\b|afvalbak|\bmet sensor\b|"
    r"\bdab radio|weerstation|ventilatorkachel|verwarming\b|powerbank|power adapter|sneakers|\bjeans\b|sweater|longsleeve|"
    r"laarzen|clogs|vacuumzak|kledinghanger|strijkplank|afdruiprek|multifunctioneel rek|badkamerrek|saladekom|mengkommen|"
    r"broodtrommel|glazen schalen|plantenspuit|warmhoudmat|\bplaid\b|hoeslaken|vuurwerk|bengaalse|knetter(rotjes|sticks| king)|"
    r"bombommetjes|fonteinen|aansteeklont|vonkenregen|pyro party|sierpakket|oud en nieuw pakket|knalpakket|"
    r"(coupe|macchiato|wijn|bier|champagne) ?glas\b|dinerbord|ontbijtbord|voorraaddozen|opbergbox")


def per_stuk(deal: str, was: float | None) -> float | None:
    """Sommige winkels geven bij een actie met meer stuks de normale prijs van het hele setje: '3 voor 4,99, van 10,77'.
    Dit geeft de normale prijs van één stuk, zodat hij bij de actieprijs per stuk past."""
    d = deal.lower()
    if not was:
        return was
    m = re.search(r"(\d+)\s*voor\s*€?\s*(\d+(?:[.,]\d+)?)", d)
    if m:  # is hij lager dan de prijs van het setje, dan was het al de prijs van één stuk
        return was / int(m.group(1)) if was > float(m.group(2).replace(",", ".")) else was
    m = re.search(r"(\d+)\+(\d+)\s*gratis", d)
    if m:
        return was / (int(m.group(1)) + int(m.group(2)))
    return was / 2 if re.search(r"2e\s*(gratis|halve)", d) else was


# ---------- categorieën (zelfde regels als index.html) ----------

def norm(s: str) -> str:
    s = unicodedata.normalize("NFD", str(s).lower())
    s = "".join(c for c in s if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9+&]+", " ", s).strip()


KW = [
    ("baby", r"luier|pampers|\bbaby(?!bel)|billendoek|waterwipes|huggies|difrax|opvolgmelk|peutermelk|fopspe|\bkids\b"),
    ("dier", r"\bkat\b|katten|\bhond|honden|catisfaction|whiskas|felix|sheba|pedigree|brokken|vogelzaad|konijn|dierenvoer"),
    ("drogist", r"deo|shampoo|conditioner|douchegel|showergel|tandpasta|tandenborstel|scheer|verband|inlegkruis|tampon|vitamine|lucovitaal|melatonine|omega 3|dagcreme|bodylotion|handzeep|make up|haarkleur|tissues|zakdoek|andrelon|head&shoulders|odorex|rexona|\bdove\b|\baxe\b|nivea|sensodyne|oral b|always|paracetamol"),
    ("huishouden", r"wasmiddel|wasverzachter|wasparfum|wascapsule|vaatwas|afwas|toiletblok|\bwc\b|luchtverfris|ambi pur|febreze|swiffer|glorix|bleek|reinig|keukenpapier|keukenrol|toiletpapier|vuilniszak|biotex|glansspoel|handwas|vloerdoek"),
    ("dranken", r"(?<![a-z])cola|fanta|sprite|bier\b|pils|wijn(?!gaard|azijn)|cava|prosecco|champagne|sap\b|juice|chouffe|liefmans|leffe|\bkrat\b|chocomel|drink\b|limonade|likeur|limoncello|amaretto|breezer|\bthee\b|koffie|\brose\b|ice tea|oasis|schweppes|tonic|\bwater\b|\bspa\b|frisdrank|taksi|fristi|punchy|soda|bubbly|electrolyte|heineken|grolsch|amstel"),
]
KW = [(c, re.compile(p)) for c, p in KW]

# Afdelingsnamen van de winkels -> categorie in de app (eerste treffer wint).
DEPT = [
    ("baby", r"baby"),
    ("dier", r"huisdier|dieren\b|^dier"),
    ("drogist", r"drogist|gezondheid|verzorging|etos"),
    ("huishouden", r"huishoud"),
    ("dranken", r"drank|dranken|bier|wijn|sap|koffie|thee|slijterij|aperitie|gall"),
]
DEPT = [(c, re.compile(p)) for c, p in DEPT]


def classify(name: str, dept: str = "", default: str = "boodschappen") -> str:
    k = norm(name)
    for c, rx in KW:
        if rx.search(k):
            return c
    d = norm(dept)
    for c, rx in DEPT:
        if d and rx.search(d):
            return c
    return default


def offer(w, n, f, d, a, b, c, p=None, o=None) -> dict:
    """Bouwt één regel voor offers.json in het formaat uit de README."""
    out = {"w": w, "n": clean(n), "f": clean(f), "d": clean(d) or "Actieprijs", "a": a, "b": b}
    p, o = r3(p), r3(o)
    if p:
        out["p"] = p
    if o and (not p or o > p + 0.004):
        out["o"] = o
    out["c"] = c
    return out
