"""Zoekt uit wat een product is als de winkel dat niet in de naam zet ("Tunupa Estate" is wijn).

Drie stappen, van zeker naar twijfel:
1. Zegt de naam of omschrijving het al, dan gebeurt er niets.
2. Anders kijken we naar wat de winkel er zelf bij zet: de afdeling, de kenmerken en de namen van de producten in de actie.
   De ophalers geven dat mee met bewijs(). Alleen als alles hetzelfde zegt, komt de soort in 's'. Zo ook bij de merken
   uit data/herkend.json.
3. Wat overblijft, komt met het plaatje in data/twijfel.json. Wie die lijst bekijkt (Claude), schrijft het antwoord in
   data/herkend.json; dat geldt daarna elke keer dat de actie terugkomt. Formaat en werkwijze: README.md.

De naam uit de folder blijft altijd zoals hij is. Liever geen soort dan een verkeerde.
"""
import json
import re
from pathlib import Path

from .common import norm

DATA = Path(__file__).resolve().parent.parent.parent / "data"

# Wat een product is, op volgorde: [soort, woorden waarmee het al duidelijk is, merken en namen waaraan je het herkent].
WIJN = (r"chardonnay|sauvignon|merlot|cabernet|shiraz|syrah|pinot|primitivo|tempranillo|garnacha|verdejo|albarino|malbec|moscato|"
        r"moscatel|riesling|gruner veltliner|sangiovese|montepulciano|nero d avola|zinfandel|carmenere|viognier|grillo|"
        r"rioja|chianti|barolo|amarone|valpolicella|ripasso|appassimento|medoc|bordeaux|bourgogne|chablis|sauternes|sancerre|"
        r"chateauneuf|cotes du rhone|touraine|crianza|puglia|"
        r"gato negro|stoney creek|willowglen|tunupa|lindeman s|jp chenet|j p chenet|villa maria|marques de caceres|antonin rodet|"
        r"concha y toro|casillero|organic wine|barefoot|gallo|i heart|drakensberg|neleman|codici masserie")
SOORTEN = [
    ("wijn", r"wijn(en)?\b|prosecco|\bcava\b|champagne|cremant|spumante|\bbubbels\b|\bport\b", WIJN),
    ("bier", r"bier\b|bieren\b|\bpils|\bipa\b|\bbock\b|bok\b|radler",
     r"heineken|amstel|hertog jan|grolsch|jupiler|corona|stella artois|brand|bud|bavaria|warsteiner|birra moretti|desperados|"
     r"affligem|leffe|grimbergen|la chouffe|chouffe|duvel|liefmans|tripel karmeliet|karmeliet|westmalle|la trappe|texels|"
     r"brugse zot|(brouwerij )?t ij|uiltje|jopen|kordaat"),
    ("whisky", r"whisk", r"glenfiddich|laphroaig|the singleton|the glenlivet|glenlivet|tamnavulin|aberlour|johnnie walker|jack daniels?|"
     r"jim beam|chivas|monkey shoulder|talisker|teeling|jura|william lawson s"),
    ("wodka", r"wodka|vodka", r"smirnoff|esbjaerg|absolut"),
    ("rum", r"\brum\b", r"bacardi|captain morgan|havana club"),
    ("gin", r"\bgin\b", r"gordon s|bombay|tanqueray|hendrick s"),
    ("jenever", r"jenever|vieux", r"hartevelt|ketel 1"),
    ("likeur", r"likeur|advocaat|limoncello|amaretto|berenburg", r"baileys|bailey s|tia maria|grand marnier|licor ?43|disaronno|passoa|villa massa|cointreau"),
    ("energydrink", r"energy ?drink|energiedrank", r"red bull|monster|bullit"),
    ("siroop", r"siroop", r"karvan cevitam"),
    ("koffie", r"koffie|coffee", r"douwe egberts|senseo|lavazza|l or|perla"),
]
SOORTEN = [(s, re.compile(woord), re.compile(rf"\b({merk})\b")) for s, woord, merk in SOORTEN]
# Alleen druiven en streken die altijd één kleur geven; Pinot Noir en Bordeaux bestaan in meer kleuren.
ROOD = re.compile(r"\b(rode|rood|merlot|cabernet|shiraz|syrah|primitivo|tempranillo|malbec|montepulciano|sangiovese|nero d avola|carmenere|"
                  r"chianti|barolo|amarone|valpolicella|ripasso|medoc|chateauneuf|crianza)\b")
WIT = re.compile(r"\b(witte|wit|blanc|chardonnay|sauvignon blanc|verdejo|albarino|riesling|viognier|grillo|gruner veltliner|pinot grigio|chablis|sauternes)\b")
ROSE = re.compile(r"\b(rose|rosado|rosato|blush|brut|moscato|prosecco|cava|cremant|spumante|mousserend|sparkling)\b")
DUIDELIJK = re.compile(r"sap\b|juice|smoothie|frisdrank|limonade|water\b|thee\b|\btea\b|cola\b|tonic|drink\b|drank\b|melk\b|chocomel|"
                       r"cocktail|seltzer|sel[tz]+er|premix|\bmix|aperiti|vermout|cognac|tequila|bitter|cappuccino|fanta|sprite|pepsi|7 ?up|"
                       r"rivella|royal club|sinas|cassis|spritz|\bspa\b|dubbelfris|taksi|capri sun|crystal clear|appelsientje|coolbest|"
                       r"breezer|crodino|aperol|berentzen|flugel")
DROGISTEN = {"Etos", "Kruidvat", "Trekpleister"}
SPULLEN = {"voordeelpakkers"}  # de afdeling van Hoogvliet met dekbedden en bekers: daar zegt de naam het al
STERK = {"whisky", "wodka", "rum", "gin", "jenever", "likeur"}
MIXBLIK = re.compile(r"\bblik|multipack|\b(2[05]0|275|330) ?ml|0 (2[05]|275|33) ?(l|liter)\b")  # Bacardi in een blikje is een mixdrankje, geen rum
ALCOHOLVRIJ = re.compile(r"\b0 0\b|alcoholvrij|alcohol free|\bfree\b")
KRAT = re.compile(r"krat|24 ?x ?30|blik|fles|liter|cl\b|ml\b|\bl\b")

# Stukken van woorden waaraan je ziet wat een boodschap is, naast de woordenlijsten van de app zelf.
STUKKEN = re.compile(
    "afbak|bagel|baguette|beenham|beignet|biscuit|bladerdeeg|bloem|boeket|bonbon|bouillon|brioche|bruschett|broodje|broden|bruistablet|buns|burger|cake|"
    "carpaccio|chips|choco|compote|cordon bleu|cracker|croissant|deeg|dessert|dipp?s|doeken|doekjes|donut|druppels|duivekater|exoten|focc?ac+ia|fondue|"
    "friet|fruit|fudge|gebak|gehakt|gemak|gembe|geurhanger|gourmet|groente|gummy|haarwax|hagelslag|handafwas|hapje|hummus|hyacint|jenever|jerky|"
    "kaars|kaas|kaki|kalkoen|kauwgom|kauwstick|kerstst|kerstsl|kibbeling|knakworst|koek|krakeling|kroepoek|kroket|kunst|lapje|lappen|likdoorn|lolly|lunchwors|"
    "luier|lychee|maaltijd|macaron|marsepein|mayonaise|medaillon|meloen|melkbrood|messen|mortadella|muffin|mousse|noodle|nootj|noten|nougat|"
    "oliebol|ontdooier|orchidee|ovenschotel|paddenstoel|pannenkoek|panty|pastei|patisserie|pindarots|pinsa|pizza|popcorn|potroos|praline|pretzel|quiche|ragout|"
    "rauwkost|reiniger|remover|rollade|rolletje|romanesco|rookworst|saus|sauzen|sappen|scharrelkip|schijven|schnitte|schnitzel|scone|servet|shampoo|sla\\b|"
    "slaverrijk|smoothie|snack|snoep|soep|speculaas|spread|sprits|stamppot|steak|stolletje|stroop|strooi|suiker|taart|tablet|tandpasta|tapas|tapenade|"
    "tiramisu|toetje|toiletblok|toiletgel|toilette|tomat|tompouc|tompoes|tortilla|trifle|truffel|tulband|vaatwas|verfrisser|vitamine|vla\\b|vlaai|"
    "salade|\\bpate\\b|stol\\b|loempia|puntjes|oester|pastinaak|kers\\b|kersen\\b|handijs|noga\\b|forel|jamon|aioli|tartelet|ontbijtgran|cranberr|passievr|poffert|theelicht|led lamp|"
    "croma|cup a soup|pastilles|reepjes|repen|spekjes|tosti|asperg|bitterbal|goudse|rasp\\b|toastje|toast\\b|bak(ken)? (en|&) braden|"
    "vlees|vlekverw|vleugel|voer\\b|wafel|wasbeurt|wasmiddel|wasverz|wc blok|worst|yoghurt|yorkham|zalm|zeep")


# Productgroepen die in de namen van de producten kunnen staan, van precies naar algemeen.
GROEPEN = [(n, re.compile(rf"({r})\b")) for n, r in [
    ("tandpasta", "tandpasta"), ("shampoo", "shampoo"), ("maandverband", "maandverband"), ("deodorant", "deodorant|deospray"),
    ("wasverzachter", "wasverzachter"), ("afwasmiddel", "(?<!vaat)afwasmiddel"), ("vaatwastabletten", "vaatwas(tabletten|capsules)"),
    ("wasmiddel", "(?<!af)wasmiddel|wascapsules"), ("toiletblok", "toiletblok"), ("tissues", "tissues"), ("luiers", "luiers?|luierbroekjes"),
    ("chips", "chips"), ("friet", "frites|friet|fries"), ("ijs", "ijsjes?|roomijs|ijs"), ("kwark", "kwark"), ("yoghurt", "yoghurt"),
    ("mozzarella", "mozzarella"), ("kaas", "kaas|kazen"), ("chocolade", "chocolade"), ("koek", "koek|koekjes|biscuits?"),
    ("crackers", "crackers?"), ("soep", "soep"), ("mayonaise", "mayonaise"), ("saus", "saus"), ("noten", "nootjes|noten|pinda s"),
    ("pizza", "pizza"), ("margarine", "margarine"), ("drop", "drop"), ("kattenvoer", "kattenvoer"), ("hondenvoer", "hondenvoer")]]


def bewijs(o: dict, plaatje=None, *teksten) -> dict:
    """Bewaart bij een actie wat de winkel er verder over zegt. '_h' gaat er in update_offers.py weer uit."""
    h = o.setdefault("_h", {"p": "", "t": []})
    h["p"] = h["p"] or plaatje or ""
    h["t"] += [t for t in (str(x or "").strip() for x in teksten) if t and t not in h["t"]]
    return o


def _delen(naam: str) -> list[str]:
    """'Duvel, Liefmans of Chouffe' -> drie namen, zonder 'alle' en verpakkingen."""
    naam = re.sub(r"\b(alle|multipacks?|kratten|soorten|0[.,]0%?|blond|bruin|original|m\.u\.v\..*)\b", " ", naam.lower())
    return [d for d in (norm(x) for x in re.split(r",|/|\*|\s(?:of|en|&)\s", naam)) if d]


def _een(tekst: str) -> str:
    """De soort van één naam, of niets als het er geen of meer dan één kan zijn."""
    raak = [s for s, woord, merk in SOORTEN if woord.search(tekst) or merk.search(tekst)]
    return raak[0] if len(raak) == 1 else ""


def soort(o: dict) -> str:
    """Wat voor drank het is, als dat zeker is en de naam het niet al zegt."""
    zelf = norm(f"{o['n']} {o.get('f') or ''}")
    if any(woord.search(zelf) for _, woord, _ in SOORTEN) or DUIDELIJK.search(zelf):
        return ""
    teksten = [norm(t) for t in (o.get("_h") or {}).get("t", [])]
    groep = {t[6:] for t in teksten if t.startswith("groep ")}
    producten = [t for t in teksten if not t.startswith("groep ")]
    uit = {_een(d) for d in _delen(o["n"])}
    if o["c"] != "dranken" and not (groep <= {"slijterij", "wijn", "bier"} and groep):
        # 'Merlotsaus' is geen wijn: buiten de dranken moet de hele naam een merk zijn, of de maat die van een fles.
        maat = norm(o.get("f") or "")
        merken = all(any(m.fullmatch(d) for _, _, m in SOORTEN) for d in _delen(o["n"]))
        if not (merken and KRAT.search(maat)) and not re.search(r"\b(0 7|0 75) l|\b(75|70) cl|\b7[05]0 ml", maat):
            return ""
    if groep == {"wijn"}:
        s = "wijn"
    else:
        per = [_een(t) for t in producten]
        s = uit.pop() if len(uit) == 1 else ""
        # De namen van de producten zelf: minstens de helft herkend, en die zeggen allemaal hetzelfde.
        if (bekend := set(per) - {""}) and per.count("") * 2 <= len(per):
            s = bekend.pop() if len(bekend) == 1 else ""
    if s in ("wijn", "bier") and groep and not groep & {s, "slijterij"} or groep & {"wijn", "bier"} and s and s not in groep:
        return ""  # de winkel zegt iets anders dan de naam: niet gokken
    if s in STERK and MIXBLIK.search(norm(f"{o['n']} {o.get('f') or ''}")):
        return ""
    if s in ("wijn", "bier"):
        namen = producten or [norm(o["n"])]
        if all(ALCOHOLVRIJ.search(t) for t in namen) or (len(_delen(o["n"])) == 1 and ALCOHOLVRIJ.search(norm(o["n"]))):
            return "alcoholvrije wijn" if s == "wijn" else "alcoholvrij bier"
    return s


def kleur(o: dict) -> str:
    """Rode of witte wijn als de namen dat zeggen, anders gewoon wijn."""
    tekst = norm(" ".join([o["n"], o.get("f") or "", *(o.get("_h") or {}).get("t", [])]))
    rood, wit = bool(ROOD.search(tekst)), bool(WIT.search(tekst))
    if rood == wit or ROSE.search(tekst) or len(_delen(o["n"])) > 1:
        return "wijn"
    return "rode wijn" if rood else "witte wijn"


def gedeeld(o: dict) -> str:
    """De productgroep die in alle namen van de producten staat: bij 'Alle Elmex' is dat tandpasta."""
    namen = [norm(t) for t in (o.get("_h") or {}).get("t", [])[1:] if not t.startswith("groep ")]
    raak = [n for n, rx in GROEPEN if len(namen) > 1 and all(rx.search(x) for x in namen)]
    return raak[0] if raak and not dict(GROEPEN)[raak[0]].search(norm(o["n"])) else ""


def woordenlijst() -> set[str]:
    """De productwoorden die de app al kent, uit de eigen lijsten."""
    uit = set()
    for p in json.loads((DATA / "ingredienten.json").read_text(encoding="utf-8"))["producten"]:
        uit |= {w for t in [p["t"], *p.get("s", [])] for w in norm(t).split()[-1:]}  # het laatste woord zegt wat het is: 'rode uien'
    for p in json.loads((DATA / "varianten.json").read_text(encoding="utf-8"))["producten"]:
        uit |= {w for t in [p["k"], *p.get("w", [])] for w in norm(t).split()[-1:]}
    uit |= {w for t in json.loads((DATA / "schapprijzen.json").read_text(encoding="utf-8"))["woorden"] for w in norm(t).split()[-1:]}
    return {w for w in uit if len(w) > 2}


def _kent(woorden: set[str], tekst: str) -> bool:
    for w in norm(tekst).split():
        kaal = re.sub(r"(en|s|e|tjes|jes)$", "", w) if len(w) > 4 else w
        if w in woorden or kaal in woorden or any(len(x) > 3 and (w.endswith(x) or kaal.endswith(x)) for x in woorden):
            return True
    return False


def onduidelijk(o: dict, woorden: set[str]) -> bool:
    """Zegt de winkel nergens wat het is? Dan is het iets om met het plaatje uit te zoeken."""
    if o["w"] in DROGISTEN:
        return False  # daar is alles verzorging, en een merk zoals Weleda heeft van alles
    tekst = f"{o['n']} {o.get('f') or ''}"
    k = norm(tekst)
    if any(w.search(k) for _, w, _ in SOORTEN) or DUIDELIJK.search(k):
        return False
    return o["c"] == "dranken" or not (STUKKEN.search(k) or _kent(woorden, tekst))


def drank(o: dict) -> bool:
    """Bier, wijn of sterke drank die tussen de boodschappen staat: 'Sonnema Berenburg, fles 1 liter'."""
    k = norm(o["n"])
    return (o["c"] == "boodschappen" and bool(re.search(r"\b(fles|flessen|blik|0 7|0 75|750 ml)\b", norm(o.get("f") or "")))
            and any(re.search(rf"({w.pattern})(?! ?\w*(azijn|saus))", k) for n, w, _ in SOORTEN if n in STERK | {"wijn", "bier"}))


def sleutel(o: dict) -> str:
    naam = re.sub(r"\s\([^)]*\)$", "", o["n"])  # zonder het merk dat aldi.py erachter zet
    return f"{o['w']}|{naam}".lower()


def lees() -> dict:
    return json.loads((DATA / "herkend.json").read_text(encoding="utf-8"))


def merk(o: dict, merken: dict) -> str | None:
    """De soort bij een merk uit herkend.json: "" = een merk met van alles, None = geen merk dat we kennen."""
    def een(t):
        t = re.sub(r"^(alle|ah|plus) ", "", t)
        return next((merken[" ".join(w[:n])] for w in [t.split()] for n in range(len(w), 0, -1) if " ".join(w[:n]) in merken), None)
    delen = [een(d) for d in _delen(o["n"].replace(" & Shoulders", "&Shoulders"))]
    if not delen or None in delen:
        return None
    return delen[0] if len(set(delen)) == 1 else ""


def verwerk(offers: list[dict], herkend: dict, woorden: set[str]) -> list[dict]:
    """Zet de soort ('s') bij de acties en geeft terug wat nog onduidelijk is. Haalt '_h' weg."""
    twijfel = {}
    for o in offers:
        h = o.pop("_h", None)
        if h is None:
            continue  # een oude actie van een winkel die nu niet lukte: die is al bekeken
        o.pop("s", None)
        r = herkend["producten"].get(sleutel(o))
        if r and r.get("p", "") in h["p"]:  # met 'p' geldt het antwoord alleen bij dat plaatje
            s, c = r.get("s", ""), r.get("c")
        else:
            s, c, r = soort({**o, "_h": h}), None, None
            if (s and o["c"] == "boodschappen") or drank(o):
                c = "dranken"
            if not s and onduidelijk(o, woorden):
                m = merk(o, herkend["merken"])
                s = m or gedeeld({**o, "_h": h})
                r = {} if m is not None or SPULLEN & {norm(t) for t in h["t"]} or sleutel(o) in herkend["gezien"] else None
        if s == "wijn":
            s = kleur({**o, "_h": h})
        if c:
            o["c"] = c
        if s:
            cat = o.pop("c")
            o["s"] = s
            o["c"] = cat
        elif r is None and onduidelijk(o, woorden):
            twijfel.setdefault(sleutel(o), {"w": o["w"], "n": o["n"], "f": o.get("f", ""), "c": o["c"], "t": h["t"][:8], "p": h["p"]})
    return list(twijfel.values())


def schrijf_twijfel(regels: list[dict]) -> None:
    lijst = ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in regels)
    (DATA / "twijfel.json").write_text(f'{{"producten":[\n{lijst}\n]}}\n', encoding="utf-8")
