"""Test van de normale prijs per stuk bij acties met meer stuks. Draaien:  python3 -m unittest discover tests"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
from aanbiedingen.common import SPULLEN, met_normaal, norm, offer, per_stuk, unit_price  # noqa: E402
from aanbiedingen.detailresult import _maat  # noqa: E402
from aanbiedingen.keuring import keur  # noqa: E402


class PerStuk(unittest.TestCase):
    def test_prijs_van_het_setje(self):
        # Echte acties van DekaMarkt en Hoogvliet, december 2026.
        for deal, was, stuk in [("3 voor 4,99", 10.77, 3.59), ("4 voor 1,99", 3.29, 0.8225), ("1+1 gratis", 7.38, 3.69),
                                ("2+3 gratis", 49.95, 9.99), ("2e halve prijs", 2.90, 1.45)]:
            self.assertAlmostEqual(per_stuk(deal, was), stuk, 3, deal)

    def test_prijs_van_een_stuk_blijft(self):
        for deal, was in [("2 voor 2,50", 1.99), ("25% korting", 4.00), ("Actieprijs", 3.00), ("1+1 gratis", None)]:
            self.assertEqual(per_stuk(deal, was), was, deal)

    def test_actieprijs_is_nooit_hoger(self):
        self.assertAlmostEqual(unit_price("2+3 gratis", per_stuk("2+3 gratis", 49.95)), 3.996, 3)


def actie(d, p=None, o=None, **extra):
    return {**offer("Winkel", "Test", "", d, "2026-12-21", "2026-12-27", "boodschappen", p, o), **extra}


class MetNormaal(unittest.TestCase):
    def test_zelfde_prijs(self):
        o = met_normaal(actie("1+1 gratis"), [(3.0, None), (3.0, None)])
        self.assertEqual((o["p"], o["o"]), (1.5, 3.0))

    def test_verschillende_prijzen(self):
        o = met_normaal(actie("25% korting", 3.0, 4.0), [(4.0, None), (8.0, None)])
        self.assertEqual(o["r"], [4.0, 8.0])
        self.assertNotIn("p", o)
        self.assertNotIn("o", o)

    def test_vaste_actieprijs_blijft(self):
        # Dirk noemt een vaste prijs soms 'Stuntprijs' of 'Kerststunt'.
        for d, p in [("Voor 3,49", 3.49), ("3 voor 5,00", 1.667), ("Kerststunt", 1.39)]:
            o = met_normaal(actie(d, p), [(3.99, None), (4.99, None)])
            self.assertEqual((o["p"], o["r"]), (p, [3.99, 4.99]), d)

    def test_prijs_per_kilo_wordt_omgerekend(self):
        self.assertEqual(met_normaal(actie("Actie", 2.99), [(6.38, 5.98)])["o"], 3.19)

    def test_lagere_schapprijs_geeft_geen_extra_korting(self):
        # Carpaccio van Dirk: folder 2,99, normaal 2,99, in de webwinkel al afgeprijsd naar 1,99.
        self.assertNotIn("o", met_normaal(actie("Feestprijs", 2.99), [(2.99, 1.99)]))


class Spullen(unittest.TestCase):
    def test_geen_apparaten_wel_boodschappen(self):
        for n in ["Robotstofzuiger", "Vuurwerkbril", "Nexxt dubbele airfryer", "Prullenbak met sensor"]:
            self.assertTrue(SPULLEN.search(norm(n)), n)
        for n in ["Gillette Sensor scheermesjes", "Pannenkoekmix", "Kaasfondue", "Knetterdrop", "Zalmfilet", "Glasreiniger"]:
            self.assertFalse(SPULLEN.search(norm(n)), n)


class Maat(unittest.TestCase):
    def test_los_per_500_gram(self):
        art = [{"offerPrice": 5.98, "productInformation": {"packaging": "1 kg"}}]
        self.assertEqual(_maat("Los", art, 2.99), "per 500 gram, los")
        self.assertEqual(_maat("Los", art, 5.98), "1 kg, los")
        self.assertEqual(_maat("Los", art, 4.00), "Los")
        self.assertEqual(_maat("Zak 250 gram", art, 5.98), "Zak 250 gram")


class Keuring(unittest.TestCase):
    def test_goede_acties_blijven(self):
        for o in [actie("1+1 gratis", 1.5, 3.0), actie("3 voor 5,00", 1.667, 2.0), actie("Voor 3,49", 3.49, 4.19),
                  actie("25% korting", 1.31, 1.75), actie("€0,20 korting", 1.89, 2.09), actie("Actieprijs", 0.69, 2.59),
                  actie("2 voor 1,00 (elders 2,38)", 0.5, 1.19), actie("Tot 18% korting", 1.69, 1.99),
                  actie("1,49 per kilo", 1.49, 1.99), actie("50% korting", r=[2.0, 9.0])]:
            voor = dict(o)
            self.assertEqual(keur(o), [], o)
            self.assertEqual(o, voor)

    def test_foute_prijzen_gaan_eruit(self):
        for o, weg in [(actie("1+1 gratis", 0.91, 7.38), "po"),  # prijs van het setje als prijs per stuk
                       (actie("25% korting", 1.0, 4.0), "po"),
                       (actie("Actieprijs", 0.2, 2.39), "o"),
                       (actie("100 gram voor 3,39", 3.39), "p"),
                       (actie("Actieprijs", 899.0), "p")]:
            self.assertTrue(keur(o), o)
            for v in weg:
                self.assertNotIn(v, o)

    def test_prijs_in_de_tekst_wint(self):
        o = actie("2 voor 5,00", 5.0)
        self.assertTrue(keur(o))
        self.assertEqual(o["p"], 2.5)


if __name__ == "__main__":
    unittest.main()
