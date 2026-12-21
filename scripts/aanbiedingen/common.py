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
        m = re.search(r"€\s*(\d+(?:[.,]\d+)?)\s*korting", d)
        if m:
            return max(was - float(m.group(1).replace(",", ".")), 0)
    m = re.match(r"voor\s*€?\s*(\d+(?:[.,]\d+)?)$", d)
    if m:
        return float(m.group(1).replace(",", "."))
    return now


# ---------- categorieën (zelfde regels als index.html) ----------

def norm(s: str) -> str:
    s = unicodedata.normalize("NFD", str(s).lower())
    s = "".join(c for c in s if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9+&]+", " ", s).strip()


KW = [
    ("baby", r"luier|pampers|\bbaby|billendoek|waterwipes|huggies|difrax|\bkids\b"),
    ("dier", r"\bkat\b|katten|\bhond|honden|catisfaction|whiskas|felix|sheba|pedigree|brokken|vogelzaad|konijn|dierenvoer"),
    ("drogist", r"deo|shampoo|conditioner|douchegel|showergel|tandpasta|tandenborstel|scheer|verband|inlegkruis|tampon|vitamine|lucovitaal|melatonine|omega 3|dagcreme|bodylotion|handzeep|make up|haarkleur|tissues|zakdoek|andrelon|head&shoulders|odorex|rexona|\bdove\b|\baxe\b|nivea|sensodyne|oral b|always|paracetamol"),
    ("huishouden", r"wasmiddel|wasverzachter|wasparfum|wascapsule|vaatwas|afwas|toiletblok|\bwc\b|luchtverfris|ambi pur|febreze|swiffer|glorix|bleek|reinig|keukenpapier|keukenrol|toiletpapier|vuilniszak|biotex|glansspoel|handwas|vloerdoek"),
    ("dranken", r"(?<![a-z])cola|fanta|sprite|bier\b|pils|wijn|cava|prosecco|champagne|sap\b|juice|chouffe|liefmans|leffe|\bkrat\b|chocomel|drink\b|limonade|likeur|limoncello|amaretto|breezer|\bthee\b|koffie|\brose\b|ice tea|oasis|schweppes|tonic|\bwater\b|\bspa\b|frisdrank|taksi|fristi|punchy|soda|bubbly|electrolyte|heineken|grolsch|amstel"),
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


MAANDEN = {m: i for i, m in enumerate(["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus",
                                       "september", "oktober", "november", "december"], 1)}
_PERIODE = re.compile(r"(\d{1,2})(?:\s+([a-z]+))?(?:\s+(\d{4}))?\s+t/m\s+(?:[a-z]+dag\s+)?(\d{1,2})\s+([a-z]+)\s+(\d{4})")
_PERIODE_NUM = re.compile(r"(\d{1,2})-(\d{1,2})-(\d{4})\s+t/m\s+(\d{1,2})-(\d{1,2})-(\d{4})")


def period(text: str):
    """Looptijd uit foldertekst: 'zondag 20 t/m zaterdag 26 december 2026', '30-11-2026 t/m 03-01-2027'.
    Geeft (van, tot) als 'jjjj-mm-dd', of None als er geen looptijd in staat."""
    t = (text or "").lower()
    m = _PERIODE_NUM.search(t)
    if m:
        d1, m1, y1, d2, m2, y2 = map(int, m.groups())
        return f"{y1}-{m1:02d}-{d1:02d}", f"{y2}-{m2:02d}-{d2:02d}"
    for m in _PERIODE.finditer(t):
        d1, mn1, y1, d2, mn2, y2 = m.groups()
        if mn2 not in MAANDEN or (mn1 and mn1 not in MAANDEN):
            continue
        m2, y2 = MAANDEN[mn2], int(y2)
        m1 = MAANDEN[mn1] if mn1 else m2
        if not mn1 and int(d1) > int(d2):  # '28 t/m 3 januari': begint in de maand ervoor
            m1 = m2 - 1 or 12
        y1 = int(y1) if y1 else (y2 - 1 if m1 > m2 else y2)
        return f"{y1}-{m1:02d}-{int(d1):02d}", f"{y2}-{m2:02d}-{int(d2):02d}"
    return None


def publitas(root: str):
    """Bladerfolder op Publitas: het adres stuurt door naar de lopende folder. Geeft (adres, spreads)."""
    with urllib.request.urlopen(urllib.request.Request(root, headers={"User-Agent": UA}), timeout=30) as r:
        base = r.geturl().split("?")[0].rstrip("/") + "/"
    return base, get_json(base + "spreads.json")


def hotspots(base: str, spread: dict) -> list:
    """De klikbare vlakken van één spread van een Publitas-folder."""
    key = "-".join(str(p["number"]) for p in spread.get("pages") or [])
    return get_json(f"{base}page/{key}/hotspots_data.json?page=1") or []


def folder_text(spreads: list) -> str:
    """Alle tekst van een Publitas-folder achter elkaar."""
    return "\n".join(p.get("text") or "" for s in spreads for p in s.get("pages") or [])
