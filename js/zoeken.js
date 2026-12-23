// Producten zoeken in de acties, met de regels voor wat wel en niet hetzelfde product is, en het voordeel van een actie schatten.
"use strict";
const isNow = o => o.a <= TODAY && TODAY <= o.b,
  isSoon = o => o.a > TODAY;
const stem = t => (t.length > 4 ? t.replace(/(en|s|e)$/, "") : t);
const BRANDW = /^(melkunie|melkan|kaasland)/;
// Meervouden die niet met "en" of "s" achter het woord werken.
const MEERVOUD = new Map(
  "ui uien,ei eieren,peer peren,tomaat tomaten,banaan bananen,druif druiven,boon bonen,kool kolen,noot noten,framboos frambozen,olijf olijven,aardappel aardappelen,garnaal garnalen,saus sauzen,kaas kazen,brood broden,radijs radijzen,champignon champignons,haas hazen,citroen citroenen,pinda pindas"
    .split(",")
    .flatMap(x => [x.split(" "), x.split(" ").reverse()]),
);
// Woorden die toevallig op een ander product eindigen: rucola is geen cola en een sinaasappel geen appel.
const VALS = [
  [/^appel/, /(sinaas|granaat|aard)appel/],
  [/^cola$/, /rucola|ruccola|chocola|piccola/],
  [/^ijs$/, /huijs|prijs|anijs|radijs|paradijs|spijs/],
  [/^pasta$/, /tandpasta|boterham|kruidenpasta|currypasta|chocopasta|hazelnootpasta|notenpasta/],
  [/^(kaas|kazen)$/, /pindakaas|leverkaas|hoofdkaas/],
  [/^(ham|hammen)$/, /boterham/],
  [/^water$/, /mondwater|reukwater|waswater|toiletwater/],
  [/^wijn$/, /zwijn/],
  [/^(kool|kolen)$/, /alcohol|houtskool|houtskolen/],
  [/^(ui|uien)$/, /trui|kuif|bui$|fruit|knoflook/],
  [/^wasmiddel/, /afwasmiddel/],
  [/^melk$/, /kokosmelk|karnemelk|koffiemelk|chocolademelk|opvolgmelk|zonnemelk|bodymelk|reinigingsmelk|amandelmelk|sojamelk|havermelk/],
  [/^boter$/, /kruidenboter|bodyboter|cacaoboter/],
  [/^thee$/, /ijsthee/],
  [/^koffie$/, /ijskoffie/],
  [/^sap$/, /schaap/],
  [/^noten$/, /muskaatnoten|kruidnoten|pepernoten/],
  [/^room$/, /ijsroom|mushroom/],
  [/^soep/, /zeep/],
];
const VERPAKWOORD = /^(per|stuk|stuks|van|t|huijs)$/;
// Namen waar het gewone woord niet in staat: een Elstar is een appel.
const OOK = [
  [/elstar|jonagold|goudreinet|royal gala|pink lady|kanzi|braeburn|granny smith/, "appels"],
  [/conference|doyenne/, "peren"],
  [/gemengd gehakt/, "half om half"],
  [/energy drink/, "energydrink"],
  [/cherry tomaten/, "cherrytomaten"],
  [/\bpils/, "bier"],
  [/spaghetti|penne|macaroni|fusilli|tagliatelle/, "pasta"],
];
const metOok = k => OOK.reduce((l, [re, w]) => (re.test(k) ? l.concat(w.split(" ")) : l), k.split(" "));
const actieWoorden = o => (o.ws = o.ws || metOok(o.k).filter(w => !VERPAKWOORD.test(w)));
function wq1(t, ws, vals) {
  let b = 0;
  const st = stem(t);
  for (const w of ws) {
    if (w === t || w === st || stem(w) === t || (w.length > 4 && stem(w) === st)) return 3;
    if ((w.endsWith(t) && t.length >= 3) || (st.length > 4 && stem(w).endsWith(st))) b = Math.max(b, vals && vals.test(w) ? 0 : 2);
    else if (w.startsWith(t) && !BRANDW.test(w)) b = Math.max(b, 1);
  }
  return b;
}
function wq(t, ws) {
  const v = VALS.find(([re]) => re.test(t)),
    m = MEERVOUD.get(t),
    q = wq1(t, ws, v && v[1]);
  return m && q < 3 ? Math.max(q, wq1(m, ws, v && v[1])) : q;
}
function mq(tk, o) {
  const ws = actieWoorden(o);
  let q = 3;
  for (const t of tk) {
    const v = wq(t, ws);
    if (!v) return 0;
    q = Math.min(q, v);
  }
  return q;
}

// --- Klopt het product ook echt? "Paprika" is de groente, geen chips met paprikasmaak ---
// Bewerkte producten, van specifiek naar algemeen: [soort, woorden, merken]. De eerste die past, bepaalt wat iets is.
const BEWERKT = [
  ["babyvoer", /\d maanden|dreumes|zuigeling|olvarit|nutrilon|ella s kitchen|organix|bambix|little steps|de kleine keuken|knijpfruit|(groente|fruit)hapje|(astro|sunny) fruits|nestle/],
  ["spullen", /machine|servies|glazen\b|glas\b|\bpan\b|pannenset|kaars|speelgoed|decoratie|balpen|schaaf|cutter|wipes|handcreme|scrub|parfum\b|\bbeauty\b|\bset\b|pers\b|snijder|molens?\b|geur/],
  ["chips", /(?<!chocolade)chips|nacho|popcorn|zoutjes|pretzel|brezel|wafels? zeezout|rijstwafel|maiswafel|kroepoek|borrel bites/, /doritos|pringles|\blay s\b|croky|bugles|cheetos|tyrrell|soletti|\bchio\b|duyvis borrel/],
  ["saus", /saus|sauzen|\bjus\b|dressing|dip\b|dips\b|tapenade|vinaigrette|pesto|passata|ketchup|mayonaise|mosterd|marinade|\bspread\b|\bcurry\b/, /heinz|calve/],
  ["kruidenmix", /kruidenmix|topping|kruidenzout|\b(?:kruiden|pasta \w+ kruiden)(?: \d|$)|bouillon|specerij|poeder\b|kruidenmolen|\bmix voor\b/],
  ["soep", /soep|soup\b|bisque/],
  ["salade", /salades?\b|salat\b|rauwkost|coleslaw|hummus|houmous|slaw\b/],
  ["maaltijd", /\bmeals?\b|\bbowl\b|verspakket|ragout|falafel|ping & klaar|roerbak sensatie|vriesvers|vers aan tafel|wokgroente|schotel|maaltijd|gratin|stamp?pot|ovenschaal|big americans|ristorante|wraphapje|pizza|pinsa|lasagne|quiche|hasselback|rosti|puree|wrap\b|tosti|flammkuchen|risotto|hartige taart|gevulde/],
  ["snack", /kroket|bitterbal|frikandel|saucijzen|schnitzel|nugget|loempia|snack(?:s|bal)?\b|hapjes|kaasstengel|sticks\b|borrelstuk|kaassouffle|beignet|bapao/, /\bmora\b/],
  ["burger", /burgers?\b/],
  ["kauwgom", /kauwgom/, /stimorol|mentos|sportlife|xylifresh/],
  ["snoep", /snoep(?!groente|tomat|paprika|komkommer)|(?<!soul|water)drop\b|dropfruit|winegum|lollys|lolly|nougat|marshmallow|pastille|zuurtjes|spekjes snoep|suikerspin|suikerdecoratie|toffee|fudge/, /haribo|autodrop|chupa chups|\bklene\b|\bvenco\b|\bredband\b|smakkers/],
  ["ijs", /\bijs\b|\w+ijsje|roomijs|schepijs|handijs|waterijs|ijsjes|sorbet|mochi/, /magnum|\bola\b|ben & jerry|viennetta/],
  ["toetje", /milkshake|mullermilk|mousse|dessert|toetje|pudding|tiramisu|cheesecake|brulee|panna cotta|trifle|tompouce|monchou/],
  ["gebak", /taart|vlaai|stol\b|stolle|cakes?\b|cakejes|muffin|gebak(?!ken)|slof|banket|scones|donut|staaf\b|kerststaaf|suikerbrood|krentenbrood|rozijnen ?brood|appeltjesbrood|kaneelbrood|karamelbrood|oliebol|appelflap|vlechtbrood|chinois|suikerschelp|brownie|kransjes|tulband|tartelette|pasteibak/],
  ["koek", /sprits|romeo\b|koek(?!en ?pan)|cookie|biscuit|speculaas|stroopwafel|wafels?\b|kruidnoten|pepernoten|krakeling|\breep\b|repen\b|mueslireep/, /\boreo\b|\blu\b/],
  ["croissant", /croissant/],
  ["cracker", /cracker|toast|beschuit|knackebrod|soepstengel/],
  ["pindakaas", /pindakaas|notenpasta|chocopasta|broodbeleg|boterhampasta/],
  ["hagelslag", /hagelslag|vlokken(?!.*haver)/],
  ["chocolademelk", /chocolademelk|chocomel/],
  ["chocolade", /choco|bonbon|truffels\b/, /milka|toblerone|\blindt\b|merci\b/],
  ["broodje", /broodje|bolletjes|bollen\b|pistolet|bagel/],
  ["stokbrood", /stokbrood|breekbrood|baguette|ciabatta|focaccia/],
  ["brood", /brood/],
  ["deeg", /deeg\b/],
  ["ontbijt", /muesli|granola|cornflakes|cruesli|havermout|ontbijtgranen|pap\b/],
  ["jam", /\bjam\b|confiture|marmelade|vruchtenspread/],
  ["stroop", /stroop\b|siroop|limonade/],
  ["moes", /moes\b|compote|fruitcocktail/, /\baarts\b/],
  ["bier", /bier|\bpils|radler/, /hertog jan|affligem|heineken|grolsch|amstel/],
  ["azijn", /azijn/],
  ["wijn", /wijn|prosecco|cava|champagne|bubbels|likeur|liqueur|seltzer|cocktail|\bgin\b|wodka|\brum\b/, /stelz|smirnoff|bacardi|freixenet/],
  ["ijsthee", /ijsthee|ice tea/],
  ["cola", /\bcola\b/],
  ["sap", /sap\b|(?:drink|drank)\b|\bwhey\b|rivella|multivit|spa touch|vifit|juice|smoothie|frisdrank|limonade|ijskoffie|fristi|sinas\b/, /appelsientje|fanta|sprite|sourcy|innocent|dubbelfris/],
  ["thee", /thee\b/, /pickwick|lipton|clipper/],
  ["creamer", /koffiemelk|creamer/],
  ["koffie", /koffie/, /senseo|nespresso/],
  ["plantmelk", /kokosmelk|haverdrink|sojadrink|amandeldrink/, /alpro|oatly/],
  ["drinkyoghurt", /drinkyoghurt/],
  ["yoghurt", /yoghurt|skyr/],
  ["kwark", /kwark/],
  ["vla", /\bvla\b|vanillevla|chocoladevla/],
  ["worst", /worst|salami|chorizo|kabanos/],
  ["smeerkaas", /smeerkaas|roomkaas|kruidenkaas|heks ?n ?kaas|monchou|zuivelspread/, /philadelphia|boursin/],
  ["kaasfondue", /fondue/],
  ["kaas", /kaas|kazen|kaasjes|mozzarella|brie\b|camembert|\bfeta\b|parmezaan|cheddar|mascarpone/],
  ["kruidenboter", /kruidenboter/],
  ["boter", /boter\b|botergoud|margarine/],
  ["melk", /melk\b/],
  ["room", /slagroom|kookroom|creme fraiche|zure room/],
  ["pate", /\bpate\b|filet americain|leverworst/],
  ["rollade", /rollade/],
  ["ham", /ham\b/],
  ["spek", /spek|bacon|pancetta/],
  ["rosbief", /rosbief|carpaccio|rookvlees/],
  ["gehaktbal", /gehaktbal|soepbal/],
  ["friet", /friet|frites|patat\b/],
  ["olie", /\w*olie\b|vet\b/],
  ["noten", /noten\b|pindas?\b|pinda s\b|cashew|amandelen|pistache|walno/, /duyvis/],
  ["pasta", /(?<!tand)pasta\b|tortell|ravioli|cannelloni|gnocchi|spaghetti|macaroni|penne|fusilli|tagliatelle|rigatoni|farfalle|noedel|noodle/],
  ["rijst", /rijst\b/],
  ["spijs", /spijs\b/],
  ["mix", /\b(?!sla)\w*mix\b/],
  ["vleeswaar", /gerookte?|rookzalm|gegrilde?|roasted|gebraden|ovengebakken/],
];
// Gewone boodschappen zonder bewerking. Staat zo'n woord op het lijstje, dan moet de actie dat product zelf zijn.
const GEWOON = new RegExp(
  "(?:" +
    "uien|ui|sjalot|knoflook|gember|prei|wortel|peen|paprika|peper|tomat|tomaat|komkommer|courgette|aubergine|broccoli|bloemkool|kool|spinazie|andijvie|spruitje|bonen|boon|erwt|linze|sugarsnap|sugar snap|peultje|paksoi|witlof|venkel|selderij|biet|asperge|champignon|paddenstoel|portobello|mais|tauge|sla|rucola|pompoen|radijs|avocado|aardappel|kriel|krieltje|olijven|olijf|kastanje|augurk|" +
    "citroen|limoen|sinaasappel|mandarijn|appel|elstar|peer|peren|banaan|banan|aardbei|framboos|framboz|bessen|bosbes|druif|druiven|mango|ananas|kiwi|meloen|perzik|abrikoos|abrikoz|pruim|rozijn|granaatappel|kers|dadel|vijg|grapefruit|" +
    "peterselie|bieslook|basilicum|koriander|munt|dille|rozemarijn|tijm|kaneel|vanille|zout|kerrie|jalapen\\w*|jalapeno|karamel|cranberry|cranberries|kokos|sesam|truffel|kurkuma|kruidnagel|pompoenpit|zonnebloempit|ricotta|quinoa|bulgur|couscous|suiker|honing|bloem|meel|gist|zetmeel|" +
    "gehakt|kipfilet|kip|kippen\\w*|kalkoen\\w*|biefstuk|bavette|ossenhaas|entrecote|varkenshaas|karbonade|procureur|spareribs?|rib|lap|rund|rundvlees|varkensvlees|lams\\w*|eend\\w*|zalm|zalmfilet|kabeljauw|pangasius|garna\\w*|tonijn|ansjovis|haring|mossel|makreel|forel|vis|vlees|groente|fruit|tofu|ei|eier|eieren|water" +
    ")(?:en|n|s|es| s)?$",
);
// Hiermee blijft het hetzelfde product: kipfilet is kip, zalmmoot is zalm. Suikerbrood is geen suiker.
const DEEL = /^(en|n|s)?(filets?|haas|haasjes|dij\w*|poot|poten|bout\w*|vleugels?|moten|moot|zijde|steaks?|blokjes|reepjes|plakken|bonen|pads?|cups?|capsules?|tabletten|brok\w*|stukken|stukjes|lappen|mix|melange|korrels|los)$/;
const soortBewerkt = (k, merk) => (BEWERKT.find(([, re]) => re.test(k)) || (merk && BEWERKT.find(([, , m]) => m && m.test(k))) || [null])[0];
// Na deze soorten volgen vaak alleen smaken: "chips naturel, paprika of pizza" blijft chips.
const SMAAK = /^(chips|kauwgom|snoep|ijs|toetje|koek|sap|wijn|salade|maaltijd|saus|ontbijt|croissant|gebak|cracker|jam)$/;
// De losse producten in een actienaam: "kaas of boter" zijn er twee. Wat na "met" komt, is alleen een ingrediënt.
function actieDelen(o) {
  if (o.dl) return o.dl;
  const naam = " " + o.n.toLowerCase().replace(/\s-(?=(of|en)\s)/g, "- ").replace(/brood (&|en) toast ?salades?/g, "salade").replace(/kies & mix/g, "").replace(/all[- ]in[- ](1|one)/g, "").replace(/van ['’´`]?t huijs|van de versafdeling|uit de keuken van( plus)?|frites uit zuyd/g, " ");
  const oms = (" " + (o.f || "")).replace(/m\.u\.v.*/i, "").replace(/\s(met|zonder)\s[^,]*/gi, " ");
  let eerder = null;
  o.dl = naam
    .replace(/\s(met|zonder|voor|in|uit|als|bij)\s[^,]*/g, " ")
    .split(/,|\/|\*|\s(?:of|en|&|\+)\s/)
    .map(s => s.trim())
    .filter(s => s && !/-$/.test(s)) // "champignon- of roomsaus": het eerste woord is maar half
    .map(s => {
      const k = norm(s),
        f = SMAAK.test(eerder) ? eerder : soortBewerkt(k, true),
        d = { k, ws: metOok(k), f };
      eerder = f || eerder;
      return d;
    });
  // Noemt de naam alleen een merk of verzamelnaam ("Hak", "Paddenstoelen"), dan telt de omschrijving mee.
  if (!o.dl.some(d => d.f || d.ws.some(w => GEWOON.test(w) && !/^paddenstoel/.test(w))))
    for (const s of oms.split(/,|\/|\.\s|\s(?:of|en)\s/)) {
      const k = norm(s),
        f = soortBewerkt(k, true);
      if (k) o.dl.push({ k, ws: metOok(k), f });
    }
  // "Champagne, water of wijnglazen": dat zijn allemaal glazen.
  if (/glazen$/.test(norm(naam))) for (const d of o.dl) d.f = "spullen";
  o.fw = norm(oms).split(" ");
  return o.dl;
}
// Echt een ander product, tenzij je er zelf om vraagt: [wat je zoekt, wat het dan niet is].
const NIET = [
  [/^(aardappels?|aardappelen)$/, /zoete aardappel|schijfjes/],
  [/^(peer|peren)$/, /stoof|gieser/],
  [/^(ui|uien)$/, /bosui|lente|zilverui|gebakken|knoflook/],
  [/^(bonen|boon)$/, /koffie/],
  [/^kastanjes?$/, /champignon|paddenstoel/],
  [/^zout$/, /spoel|bad|vaatwas|zoute\b|kruiden|selderij/],
  [/^suiker$/, /vrij|vanille|zonder|geen suiker|\b0 suiker/],
  [/^paprikas?$/, /kikkererwt|verstegen|drogheria|euroma|chinata|milde paprika|poeder|powder/],
  [/^mosterd$/, /saus|honing|rollade|dille|kaas|ham\b|cervelaat|mayonaise/],
  [/olie$/, /tonijn|makreel|sardine|ansjovis/],
  [/^azijn$/, /schoonmaak/],
  [/^sap$/, /op sap|diksap/],
  [/^honing$/, /strepsils|ricola|pomelo/],
  [/stroop$/, /hoest|laxeer|bronch|hedera|lactulose|kaneel/],
  [/^pizzas?$/, /kruiden|\bkaas 40|crust|spice/],
  [/^(druif|druiven)$/, /citroen|drank|blauwe bes appel/],
  [/^appels?$/, /moes|gedroogd/],
  [/^water$/, /micell|mond|gezicht|vitamin|glazen|tonijn/],
  [/^(bier|pils|speciaalbier)$/, /alcoholvrij|\b0 0\b|\brose\b/],
  [/^melk$/, /geiten|baby|peuter/],
  [/^slagroom$/, /spuit/],
  [/^(roomboter|boter)$/, /kaneel|suiker|knoflook|truffel|body/],
  [/^(ei|eieren)$/, /gekookt|kwartel|chocola|paas/],
  [/^broodjes?$/, /burger|kruidenboter|knoflook|party|saucijzen/],
  [/^gehakt$/, /gehakte\b|spinazie|italiaans|noorder|gekruid/],
  [/^kipfilets?$/, /provenc|pittig|kruiden/],
  [/^biefstuk$/, /hert|duitse/],
  [/^(wortels?|wortelen|worteltjes|winterpeen|peen)$/, /erwt/],
  [/^(spaghetti|macaroni)$/, /groente/],
  [/^kruidenboter$/, /kriel|aardappel/],
  [/^(sambal|salami|serranoham)$/, /kaas|rolletje|pizza/],
  [/^(bacon|spek)$/, /aardappel/],
  [/^ham$/, /grissini|macaroni/],
  [/^(citroen|citroenen|limoen|limoenen)$/, /water|limonade/],
  [/^(tomaat|tomaten)$/, /polpa/],
  [/^witlof$/, /appel/],
  [/^spekreepjes$/, /gebakken/],
  [/^varkenshaas$/, /culinair|spek|champignon|saus/],
  [/^tonijn$/, /steak/],
  [/^chocolade$/, /druiven|\bkip\b|biljet|munt|kerstman|smelt/],
  [/^croissants?$/, /oreo|vulling/],
  [/^pasta$/, /voorraadpot/],
  [/^popcorn$/, /chupa/],
  [/^brie$/, /portobello|ovenschaal/],
  [/^kaas$/, /geraspt|paneer|mascarpone|macaroni|noten\b|tortilla/],
  [/^jonge kaas$/, /belegen/],
  [/^belegen kaas$/, /jong/],
  [/^shampoo$/, /droog/],
  [/^(ham)?burgers?$/, /brood/],
  [/^kip$/, /eieren|saus|advocaat/],
  [/^vis$/, /gebakken|marine|tales/],
  [/^fruit$/, /knijp|passie|\bspa\b/],
  [/^noten$/, /borrel|tijger/],
  [/^(wijn|rode wijn|witte wijn|rose|prosecco|champagne)$/, /alcoholvrij|\b0 0\b|glazen|\bbier/],
  [/^room$/, /tokkel/],
  [/^taart$/, /ijstaart/],
  [/batterij(en)?$/, /hoor/],
  [/^tacos?$/, /style|doritos/],
  [/^tandenborstels?$/, /philips|sonicare|elektrisch|opzet/],
  [/^kaars(en|je|jes)?$/, /\bled\b/],
  [/^gourmet$/, /\blay s\b|tristar/],
  [/^knoflook$/, /uien|garnalen|roerbak/],
  [/^toiletpapier$|^wc papier$/, /vochtig/],
];
const VEGA = /\bveg(a|et)|plantaardig|redefine|vivera|garden gourmet|valess|beyond meat/;
const NIETETEN = /^(drogist|baby|huishouden|dier)$/;
const DIERMERK = /gourmet gold|lily s kitchen|\bsheba\b|whiskas|\bcesar\b|pedigree/;
const VRAAGSOORT = new Map();
function vraagSoort(t) {
  if (!VRAAGSOORT.has(t)) {
    const k = norm(t.toLowerCase().replace(/\s(met|zonder|voor|in|uit)\s.*/, "")),
      ws = k.split(" "),
      f = soortBewerkt(k, false),
      gewoon = ws.filter(w => GEWOON.test(w));
    // Het laatste woord zegt wat het is: "rode wijn", "geraspte kaas", "blauwe bessen".
    const hoofd = f ? ws.filter(w => soortBewerkt(w, false) === f).pop() || ws[ws.length - 1] : gewoon.pop();
    VRAAGSOORT.set(t, hoofd ? { k, hoofd, f: f || soortBewerkt(k, true), eten: !NIETETEN.test(cls(k)) } : null);
  }
  return VRAAGSOORT.get(t);
}
// js/varianten.js en js/keuze.js vullen deze twee in: welke soort je bedoelt en wat je als fout hebt gemeld.
//   t = het woord om op te zoeken, ok = controle op de actie, vega = vegetarisch gevraagd,
//   mag = bewerkte soorten die bij deze variant wel mogen ("-" = geen enkele extra)
let bedoeld = t => ({ t, ok: null }),
  isFout = () => false;
// Hoort deze actie bij wat er op het lijstje staat?
function hoortBij(t, o) {
  if (norm(t) === norm(o.n)) return !isFout(t, o); // precies deze actie gekozen
  const b = bedoeld(t);
  return past(b.t, o, b) && (!b.ok || b.ok(o)) && !isFout(t, o);
}
function past(t, o, { mag, vega } = {}) {
  const kt = norm(t),
    kn = norm(o.n);
  if (kn === kt) return true; // precies deze actie gekozen
  const w = kt.split(" ").pop();
  if (!vega && VEGA.test(kn) && !VEGA.test(kt)) return false;
  if (!mag && NIET.some(([wat, niet]) => (wat.test(w) || wat.test(kt)) && !niet.test(kt) && nietAlles(o, wat, niet, kn))) return false;
  const v = vraagSoort(t),
    delen = actieDelen(o);
  if (!v)
    // Een merk, of een woord dat we niet kennen: alleen niet als het om een ingrediënt gaat ("met cranberries").
    return delen.some(d => wq(w, d.ws)) || !!wq(w, o.fw) || !!wq(w, norm(o.w).split(" "));
  if (v.eten && (NIETETEN.test(o.c) || DIERMERK.test(kn))) return false;
  if (!v.f && /smaak\b/.test(kn)) return false; // "jalapeñosmaak"
  // Iets onbewerkts zoals paprika of suiker: dan mag er niets bewerkts in de naam staan.
  if (!v.f && delen.some(d => d.f && !(mag || "").split(" ").includes(d.f) && !(v.hoofd === "zalm" && d.f === "vleeswaar"))) return false;
  return delen.some(d => {
    if (d.f !== v.f && v.f) return false;
    // "Lay's of Doritos" is al chips; het woord zelf staat dan in de omschrijving.
    if (v.f && wq(v.hoofd, o.fw) >= 2) return true;
    const q = wq(v.hoofd, d.ws);
    return q >= 2 || (q === 1 && d.ws.some(x => x.startsWith(v.hoofd) && DEEL.test(x.slice(v.hoofd.length))));
  });
}
// Bij "stoofperen of handperen" is één van de twee nog goed; staat er maar één product, dan telt de hele naam.
function nietAlles(o, wat, niet, kn) {
  const d = actieDelen(o).filter(x => x.ws.some(y => wat.test(y) || niet.test(y)));
  return d.length < 2 ? niet.test(kn) : d.every(x => niet.test(x.k));
}
// ruim = true: gewoon zoeken op tekst, zoals op de tab Aanbiedingen.
function matches(txt, pool, ruim) {
  const tk = norm(ruim ? txt : bedoeld(txt).t).split(" ").filter(Boolean);
  if (!tk.length) return [];
  const r = [];
  let best = 0;
  for (const o of pool) {
    const q = mq(tk, o);
    if (q && (ruim || hoortBij(txt, o))) {
      r.push([o, q]);
      best = Math.max(best, q);
    }
  }
  return r.filter(x => x[1] === best || x[1] >= 2).map(x => x[0]);
}

const HUIS = /^(ah|jumbo|plus|1 de beste|hoogvliet|g woon|deka|poiesz|kruidvat|etos|da|lidl|aldi)\b/;
function est(o) {
  let p = o.p,
    old = o.o,
    pct = null,
    m,
    eurOff = 0;
  const d = o.d.toLowerCase();
  if (!(p && old && old > p)) {
    if ((m = d.match(/(\d+)\s*\+\s*(\d+)/))) pct = +m[2] / (+m[1] + +m[2]);
    else if (/2e\s*gratis/.test(d)) pct = 0.5;
    else if (/2e\s*halve/.test(d)) pct = 0.25;
    else if ((m = d.match(/€\s*(\d+)(?:[,.](\d{2}))?\s*korting/))) {
      eurOff = +m[1] + (m[2] ? +("0." + m[2]) : 0);
      if (o.o) pct = eurOff / o.o;
    } else if ((m = d.match(/(\d+)\s*%/))) pct = +m[1] / 100;
    if (!p && (m = d.match(/(\d+)\s*voor\s*(\d+)(?:[,.](\d{1,2}))?/)))
      p = (+m[2] + (m[3] ? +("0." + m[3].padEnd(2, "0")) : 0)) / +m[1];
    else if (!p && (m = d.match(/(?:^|\s)voor\s*(\d+)[,.](\d{2})/))) p = +(m[1] + "." + m[2]);
    if (p && pct && !old) old = r2(p / (1 - pct));
  }
  if (p && old && old > p) pct = 1 - p / old;
  const sav = p && old ? old - p : eurOff ? eurOff : pct ? pct * 2.5 : 0;
  return { p: p ? r2(p) : null, o: old ? r2(old) : null, pct, sav: r2(sav), approx: !(p && old), eurOff };
}
// Zonder prijs (vaak acties op een hele reeks, "Alle Axe") schatten we het voordeel per stuk met
// het onderste kwartiel van de normale prijzen uit de folders in dezelfde categorie: liever te laag dan te hoog.
function fillBase(L) {
  const q1 = a => {
    a = [...a].sort((x, y) => x - y);
    return a[Math.floor((a.length - 1) / 4)];
  };
  const by = {},
    all = [];
  for (const o of L)
    if (o.o) {
      (by[o.c] = by[o.c] || []).push(o.o);
      all.push(o.o);
    }
  const fb = all.length >= 10 ? q1(all) : 2.5;
  for (const o of L)
    if (!o.e.p && o.e.pct && !o.e.eurOff) {
      const b = (by[o.c] || []).length >= 30 ? q1(by[o.c]) : fb;
      o.e.base = r2(b);
      o.e.sav = r2(o.e.pct * b);
    }
}
