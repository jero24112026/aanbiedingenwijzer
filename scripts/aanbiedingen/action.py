"""Action: action.com/nl-nl/weekactie is een Next.js-pagina met ruim 20 producten per pagina
(?page=1, 2, ...). In de server-payload (self.__next_f) staat per product de titel, de
omschrijving, de actieprijs en de oude prijs, en een sticker 'Weekactie' met '16-12 t/m 22-12'.

Action is vooral non-food. We houden alleen wat in een van de categorieën van de app valt:
drogist, huishouden, dier, baby, dranken en snoep/koek (boodschappen).
"""
import datetime as dt
import re

from .common import classify, json_at, next_flight, norm, num, offer, today, get

CHAINS = ["Action"]
URL = "https://www.action.com/nl-nl/weekactie/?page={}"
FOOD = re.compile(r"snoep|lolly|lollies|zuurstok|bonbon|chocola|koek|chips|drop\b|winegum|kauwgom|"
                  r"noten|pinda|marshmallow|speklolly|candy|thee\b|koffie|celebrations|gummy|peelerz|wafel|snacks?\b|"
                  r"cake\b|haribo|smarties|kinder bueno|^lion\b|^tuc\b|bifi|jerky|hershey|lentilky|"
                  r"olijfolie|oliespray")
NONFOOD = re.compile(r"\bpan\b|koekenpan|bord\b|schaal\b|lepel|vork|mes\b|messen|puzzel|tafel|lamp|"
                     r"verlichting|sokken|panty|pyjama|kleding|speelgoed|verrassingsbal|batterij|kaars|"
                     r"decoratie|glazen|koeler|apparaat|massage")
# Een maat in cm, kledingmaten of volt in de omschrijving: geen boodschap maar een gebruiksvoorwerp.
NONFOOD_SIZE = re.compile(r"\bcm\b|maten|volt|delig")


def _dates(label: str):
    m = re.search(r"(\d{1,2})-(\d{1,2})\s*t/m\s*(\d{1,2})-(\d{1,2})", label or "")
    if not m:
        return None, None
    now = dt.date.fromisoformat(today())
    d1, m1, d2, m2 = map(int, m.groups())
    y1 = now.year + (1 if m1 < now.month - 6 else 0) - (1 if m1 > now.month + 6 else 0)
    a = dt.date(y1, m1, d1)
    b = dt.date(y1 + (1 if m2 < m1 else 0), m2, d2)
    return a.isoformat(), b.isoformat()


def _products(raw: str):
    for m in re.finditer(r'"product":\{"id":"', raw):
        try:
            yield json_at(raw, m.start() + len('"product":'))
        except ValueError:
            continue


def fetch():
    out, seen = [], set()
    for page in range(1, 16):
        deals = [p for p in _products(next_flight(get(URL.format(page)))) if p.get("isDeal")]
        new = [p for p in deals if p.get("id") not in seen]
        if not new:
            break
        for p in new:
            seen.add(p.get("id"))
            name = (p.get("title") or "").strip()
            k = norm(name)
            size = (p.get("description") or "").split("|")[0].strip()
            if NONFOOD.search(k) or NONFOOD_SIZE.search(norm(p.get("description") or "")):
                continue
            c = "drogist" if "micellair" in k else classify(name, "", "")  # geen drank
            if not c:
                if not FOOD.search(k):
                    continue
                c = "boodschappen"
            label = next((s.get("subValue") for s in p.get("stickers") or [] if s.get("code") == "IS_DEAL"), "")
            a, b = _dates(label)
            price = p.get("price") or {}
            now = num((price.get("current") or {}).get("amount"))
            was = num((price.get("original") or {}).get("amount"))
            if not (a and b and now):
                continue
            out.append(offer("Action", name, size, "Weekactie", a, b, c, now, was))
    return out
