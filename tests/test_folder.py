import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
from aanbiedingen import kruidvat, lidl  # noqa: E402


def link(titel, slug, links=0.1):
    return {"type": "externalLink", "title": "Bekijk " + titel, "position": {"left": links},
            "url": "https://www.kruidvat.nl/a/123/" + slug}


def lees(tekst, *links):
    return {n: (f, d) for (n, f), d in kruidvat.lees_spread([{"text": tekst, "number": 1}], list(links))}


class Folder(unittest.TestCase):
    def test_bedrag_korting_is_geen_procent(self):
        self.assertEqual(kruidvat._deal("https://x.nl/a/1/philips-oneblade-20-00-korting"), "20,00 korting")
        self.assertEqual(kruidvat._deal("https://x.nl/a/1/fixodent-50-korting"), "50% korting")
        self.assertIsNone(kruidvat._deal("https://x.nl/a/1/iets-00-korting"))

    def test_naam_en_uitzondering_uit_de_folder(self):
        r = lees("Hansaplast Second Skin**\n2 VOOR\ne ART IKEL\n1.\n00\nPrijsvoorbeeld:\npleisters\nSecond Skin Small\n"
                 "2 x 10 stuks\n12.98\nDurex\nM.u.v. condooms 144-pak en\nglijmiddel 250.\n1+1\n",
                 link("Hansaplast 2E Voor 1 00", "hansaplast-2e-voor-1-00"), link("Durex 11 Gratis", "durex-11-gratis"))
        self.assertEqual(r, {"Hansaplast Second Skin": ("", "2e voor 1,00"),
                             "Durex": ("M.u.v. condooms 144-pak en glijmiddel 250.", "1+1 gratis")})

    def test_klantenkaart(self):
        r = lees("Vitamine C**\n1+1\nPrijsvoorbeeld:\ngebufferde vitamine C\n2 VOOR\n13.98\nDavitamon**\n1+1\nmet je kaart\n",
                 link("Vitamine C 1+1 Gratis", "vitamine-c-11-gratis"), link("Davitamon 1+1 Gratis", "davitamon-11-gratis"))
        self.assertEqual(r["Vitamine C"][0], "")
        self.assertEqual(r["Davitamon"][0], "Alleen met klantenkaart.")

    def test_diverse_merken_krijgt_de_merken_of_valt_weg(self):
        tekst = "Andrélon, Axe, Dove, Neutral,\nRexona en Zwitsal\nM.u.v. grootformaten.\n2\ne\nHALVE*\nPRIJS\n"
        diverse = link("Diverse Merken 2E Halve Prijs", "diverse-merken-2e-halve-prijs")
        self.assertEqual(lees(tekst, diverse),
                         {"Andrélon, Axe, Dove, Neutral, Rexona en Zwitsal": ("M.u.v. grootformaten.", "2e halve prijs")})
        self.assertEqual(lees("Alle elektrische\nhaartools\n", diverse), {})

    def test_onzeker_kopje_wordt_gemeld(self):
        r = lees("Gillette en Gillette Venus\nscheerapparaat\nM.u.v. voordeelpakken.\n15\n00\n",
                 link("Gillette Scheermesjes 11 Gratis", "gillette-scheermesjes-11-gratis"))
        self.assertEqual(r, {"Gillette Scheermesjes": (kruidvat.ONZEKER, "1+1 gratis")})

    def test_ander_merk_met_hetzelfde_soort(self):
        r = lees("CB12 mondwater\n2 VOOR\n15.\n00\nZendium en Prodent\nmondverzorging\n2+2\n",
                 link("Cb12 Mondverzorging 2 Voor 15 00", "cb12-mondverzorging-2-voor-15-00"))
        self.assertIn("CB12 mondwater", r)

    def test_begindag_van_de_voorkant(self):
        t = "WEEK\n52\nGeldig van di 22 t/m\nzo 27 december 2026"
        self.assertEqual(kruidvat._begin("2026-12-21", "2026-12-27", t), "2026-12-22")
        self.assertEqual(kruidvat._begin("2026-12-21", "2026-12-27", "Kerst"), "2026-12-21")
        t = "Geldig van di 29 december 2026\nt/m zo 10 januari 2027"
        self.assertEqual(kruidvat._begin("2026-12-28", "2027-01-10", t), "2026-12-29")

    def test_vms_zijn_vitamines(self):
        tekst = "Kruidvat en Kruidvat Science\nvitamine, mineralen en\nsupplementen**\nM.u.v. Melatonine 3 en 5 mg.\n2+1\nGRATIS*"
        spots = [{"type": "externalLink", "url": "https://www.kruidvat.nl/a/1/kruidvat-vms-21-gratis", "title": "Bekijk Kruidvat Vms 21 Gratis"}]
        self.assertEqual(kruidvat.lees_spread([{"number": 1, "text": tekst}], spots),
                         [(("Kruidvat en Kruidvat Science vitamine, mineralen en supplementen", "M.u.v. Melatonine 3 en 5 mg."), "2+1 gratis")])

    def test_categorie(self):
        self.assertEqual(kruidvat.categorie("Alle micellair water"), "drogist")
        self.assertEqual(kruidvat.categorie("Ella’s Kitchen"), "baby")
        self.assertEqual(kruidvat.categorie("Kruidvat opvolgmelk en peutermelk"), "baby")


def tegel(naam, prijs, eind, plus=None):
    r = {"currentPrice": {"price": prijs, "startDate": "2026-12-16T00:00:00Z", "endDate": eind + "T12:00:00Z"}}
    if plus:
        r["currentLidlPlusPrice"] = {"price": {"price": plus, "startDate": "2026-12-21T00:00:00Z", "endDate": "2026-12-27T12:00:00Z"}}
    return {"fullTitle": naam, "regionsPrices": {"1": r}}


class Lidl(unittest.TestCase):
    def test_afdeling_alleen_echte_acties(self):
        acties = [tegel("Chocomel", 1.49, "2026-12-27")]
        rest = [tegel("Chocomel", 1.49, "2026-12-27"), tegel("Satésaus", 1.89, "2026-12-27"),
                tegel("Courgette", 0.72, "2026-12-31"), tegel("Avocado", 1.29, "2200-01-01", 0.69), tegel("Prei", 1.0, "2200-01-01")]
        r = {o["n"]: o for o in lidl.lees(acties, rest)}
        self.assertEqual(list(r), ["Chocomel", "Satésaus", "Avocado"])
        self.assertEqual((r["Avocado"]["p"], r["Avocado"]["o"], r["Avocado"]["d"]), (0.69, 1.29, "Met Lidl Plus: actieprijs"))


if __name__ == "__main__":
    unittest.main()
