"""Gedeeld door de groothandels: de folder zoeken op Publitas, btw bepalen en een actie maken.

Folderprijzen van groothandels zijn zonder btw. In offers.json is `p` (en `o`) mét btw, want dat reken je af,
en `x` de folderprijs zonder btw. Weten we het tarief niet zeker, dan valt het artikel af.
"""
import io
import re
import urllib.request

from .common import UA, classify, clean, get, norm, offer, r3

ALCOHOL = re.compile(r"\b(bier\w*|\w*bier|pils\w*|\w+wijn|wijn\w*|cava|prosecco|champagne|cremant|gin|vodka|wodka|rum|whisk\w*|"
                     r"likeur\w*|jenever|cognac|port|sherry|vermouth|advocaat|bacardi|licor|aperol|campari|tequila|limoncello|"
                     r"amaretto|baileys|ale|ipa|tripel|dubbel|blond|weizen|cider|radler|brut|spritz\w*|jagermeister|vieux|"
                     r"brandy|grappa|ouzo|sambuca|malibu|hard iced tea|heineken|grolsch|amstel|hertog jan|affligem|leffe)\b")
ALCOHOLVRIJ = re.compile(r"alcoholvrij|alcohol ?free|0 ?0\b|\b0 [0-5]\b|mocktail")
FRIS = re.compile(r"fris|water|sap\b|siroop|limonade|\bthee\b|tea\b|koffie|cola|fanta|sprite|sisi|pepsi|7 ?up|tonic|bitter lemon|"
                  r"ginger|melk|chocomel|fristi|juice|smoothie|energy|red bull|saus|olie|azijn|room|dressing|bouillon|lemonade")
KEUKEN = re.compile(r"wijn(saus|azijn|gelei)|(rode|witte) wijn(saus|azijn)|met (rode|witte) wijn|rumrozijn|stoof|biersaus|bierworst")


GEWICHT = re.compile(r"\d\s*(gram|gr|g|kilo|kg)\b|per kilo", re.I)
VLOEIBAAR = re.compile(r"\d\s*(ml|cl|centiliter|dl|l|liter)\b|literfles|\bfles\b|\bfust\b", re.I)
# Keukengerei en servies: geen boodschappen.
SPULLEN = re.compile(r"\bpan\b|pannen|\w*glazen|\w*glas\b|servies|bestek|\bbord\w*|\bmessen|\bkaars\w*|\w*kaarsen|\w*lichten|servet\w*|"
                     r"folie|zakken\b|thermometer|whip\b|apparaat|machine|fontein|zuiger|etiket\w*|frituur \d|bakplaat|molens?\b")


def btw(naam: str, maat: str, c: str) -> int | None:
    """9 of 21; None als het niet zeker is (bijvoorbeeld alcoholvrij bier of een fles zonder herkenbare inhoud)."""
    k, alles = norm(naam), f"{naam} {maat}"
    if c in ("drogist", "huishouden", "dier"):
        return 21
    if c == "baby" or SPULLEN.search(k):
        return None  # luiers 21%, babyvoeding 9%
    if GEWICHT.search(maat):
        return 9
    if not VLOEIBAAR.search(alles):
        return None  # geen gewicht en geen inhoud: meestal geen eten
    if ALCOHOL.search(k) and not KEUKEN.search(k):
        return None if ALCOHOLVRIJ.search(k) else 21
    if re.search(r"\d\s*(cl|centiliter)\b|\bfust\b|literfles|per fles", alles, re.I) and not FRIS.search(k):
        return None
    return 9


def kort(s: str, n: int = 80) -> str:
    return s if len(s) <= n else s[:n].rsplit(" ", 1)[0].rstrip(" ,-")


def actie(winkel: str, naam: str, maat: str, x: float, a: str, b: str, oud: float | None = None, deal="Folderprijs"):
    """Eén regel voor offers.json, of None als het artikel niet in de app hoort."""
    naam, maat = clean(naam), clean(maat)
    c = "huishouden" if re.search(r"waspoeder|allesreiniger", naam, re.I) else classify(naam)
    if GEWICHT.search(maat) and (c == "dier" and re.search(r"konijn|haas", naam, re.I) or c == "dranken" and not re.search(r"koffie|espresso|\bthee", naam, re.I)):
        c = "boodschappen"  # konijnenbout, wildzwijn
    t = btw(naam, maat, c)
    if not naam or not x or t is None:
        return None
    if c in ("boodschappen", "dranken"):
        c = "dranken" if t == 21 or c == "dranken" else c
    if oud and oud <= x:
        oud = None
    o = offer(winkel, kort(naam), maat, deal, a, b, c, round(x * (1 + t / 100), 2), round(oud * (1 + t / 100), 2) if oud else None)
    o["x"] = r3(x)
    return o


def eenduidig(acties: list) -> list[dict]:
    """Zonder lege regels, en zonder artikelen die met dezelfde naam en inhoud twee prijzen hebben."""
    prijzen: dict[tuple, set] = {}
    for o in filter(None, acties):
        prijzen.setdefault((o["n"], o["f"]), set()).add(o["x"])
    return [o for o in acties if o and len(prijzen[o["n"], o["f"]]) == 1]


def folder_pdf(url: str) -> io.BytesIO:
    """De pdf achter een Publitas-folder."""
    m = re.search(r"https://view\.publitas\.com/\d+/\d+/pdfs/[a-f0-9-]+\.pdf", get(url).replace("\\u002F", "/").replace("\\/", "/"))
    if not m:
        raise ValueError(f"geen pdf bij {url}")
    with urllib.request.urlopen(urllib.request.Request(m.group(0), headers={"User-Agent": UA}), timeout=300) as r:
        return io.BytesIO(r.read())


def regels(page) -> list[dict]:
    """Stukjes tekst van één pagina, met plaats, grootte en lettertype."""
    return [{"text": w["text"], "size": w["size"], "font": w["fontname"], "x0": w["x0"], "x1": w["x1"], "top": w["top"]}
            for w in page.extract_words(extra_attrs=["size", "fontname"], keep_blank_chars=True, x_tolerance=2) if w["text"].strip()]
