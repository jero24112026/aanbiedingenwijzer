"""DA: de actieregels van da.nl/aanbiedingen plus de duidelijke acties uit de folder (Publitas).

- da.nl/aanbiedingen (Magento, Next.js) heeft in __NEXT_DATA__ een filter 'Categorie' (active_rules) met alle
  lopende acties: 'Lucovitaal - 1+1 gratis' (340 producten), 'Calvin Klein CKIN2U Man edt 100 ml - Voor 23,99'.
  Eén regel per actie, niet per product.
- De folder op view.publitas.com/da-drogisterij heeft geen productvlakken, wel tekst. We nemen alleen blokken
  die precies zo zijn opgebouwd: actie ('1+1 GRATIS'), merk, 'Bijv. ...', normale prijs en prijs per stuk.
- De looptijd staat op de voorpagina van de folder: 'Maandag 7 t/m zondag 27 december 2026'.
"""
import json
import re

from .common import folder_text, get, nice_deal, norm, num, offer, period, publitas, unit_price

URL = "https://www.da.nl/aanbiedingen"
FOLDER = "https://view.publitas.com/da-drogisterij"
BLOK = re.compile(r"(\d\+\d)\s*\n\s*GRATIS\s*\n\s*\n([^\n]{2,40})\n(Bijv\.[^\n]{3,80})\n\s*\n(\d+\.\d\d) (\d+\.\d\d)\s*\n")
BABY = re.compile(r"luier|zuigeling|babyvoeding|olvarit|nutrilon")


def _cat(name):
    return "baby" if BABY.search(norm(name)) else "drogist"


def _site(a, b):
    t = get(URL, timeout=60)
    m = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', t, re.S)
    aggs = json.loads(m.group(1))["props"]["pageProps"]["products"]["aggregations"]
    out = []
    for agg in aggs:
        if agg.get("attribute_code") != "active_rules":
            continue
        for o in agg.get("options") or []:
            name, _, deal = (o.get("label") or "").rpartition(" - ")
            deal = nice_deal(deal)
            if not name or not re.search(r"\d", deal):
                continue
            pm = re.fullmatch(r"Voor (\d+,\d\d)", deal)
            p = num(pm.group(1)) if pm else None
            n = f"{name} (alle producten)" if (o.get("count") or 0) > 1 else name
            out.append(offer("DA", n, "", deal, a, b, _cat(name), p))
    return out


def _folder(text, a, b):
    out = []
    for m in BLOK.finditer(text):
        deal, merk, f, totaal, _ = m.groups()  # '1+1': normale prijs van twee stuks, dan wat je betaalt
        d = f"{deal} gratis"
        stuk = num(totaal) / sum(int(x) for x in deal.split("+"))
        merk = merk.strip().title() if merk.isupper() else merk.strip()
        out.append(offer("DA", merk, f, d, a, b, _cat(merk), unit_price(d, stuk), stuk))
    return out


def fetch():
    _, spreads = publitas(FOLDER)
    text = folder_text(spreads)
    looptijd = period(folder_text(spreads[:1])) or period(text)
    if not looptijd:
        raise ValueError("geen looptijd gevonden in de DA-folder")
    a, b = looptijd
    out = _folder(text, a, b)
    try:
        out += _site(a, b)
    except Exception as e:  # noqa: BLE001  de site reageert vanaf GitHub soms niet: dan alleen de folder
        print(f"DA: da.nl/aanbiedingen niet gelukt ({e}), alleen de folder")
    return out
