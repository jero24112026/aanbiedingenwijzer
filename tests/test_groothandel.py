"""Test van het lezen van de folders van Hanos en Sligro. Draaien:  python3 -m unittest discover tests"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
from aanbiedingen import hanos, sligro  # noqa: E402
from aanbiedingen.groothandel import actie, btw, eenduidig  # noqa: E402

B, BK, MD, DEMI = "X-Bold", "X-Bk", "X-Md", "X-Demi"


def r(text, size, font, x0, x1, top):
    return {"text": text, "size": size, "font": font, "x0": x0, "x1": x1, "top": top}


HANOS = [
    # Eén prijs, met oude prijs in het label.
    r("Page", 8, MD, 37, 60, 201), r("Toiletpapier", 10, B, 37, 100, 212), r("Pak 24 rollen | 60004940", 8, BK, 37, 130, 226),
    r("20,75", 8, DEMI, 232, 255, 199), r("12,", 30, B, 196, 241, 210), r("95", 17.5, B, 235, 255, 210),
    # Elke soort een eigen prijs.
    r("Dips", 10, B, 281, 310, 212), r("Bak 200 gram", 8, BK, 281, 330, 226),
    r("• Original | 40901015 ", 8, BK, 281, 366, 238), r("1,75", 8, B, 366, 383, 238),
    r("• Pompoen | 40002700 ", 8, BK, 281, 368, 250), r("1,95", 8, B, 368, 385, 250),
    r("vanaf", 8, DEMI, 476, 499, 223), r("1,", 30, B, 455, 483, 234), r("75", 17.5, B, 477, 499, 234),
    # Prijs die bij geen enkel vak past.
    r("9,", 30, B, 699, 727, 500), r("95", 17.5, B, 721, 743, 500),
]
U, UB, G = "UniversLTStd", "UniversLTStd-Bold", "ITCAvantGardeStd-Demi"
SLIGRO = [
    r("SmitVis Vissoep", 13, UB, 30, 132, 554), r("Bouillabaisse", 7.5, U, 30, 77, 570), r("Art.nr. 706436", 6, U, 30, 70, 580),
    r("Emmer 1 kilo ", 7.5, U, 30, 79, 588.6), r("10.95", 7.5, UB, 79, 99, 588.6), r("9.99", 11.5, UB, 101, 123, 585.6),
    # De nieuwe prijs staat alleen groot onder het artikel.
    r("Mascarpone", 13, UB, 313, 388, 498), r("Bak 500 gram ", 7.5, U, 313, 364, 514), r("5.39", 7.5, UB, 364, 379, 514),
    r("4", 48, G, 312, 340, 534), r(".", 48, G, 340, 356, 534), r("50", 24, G, 345, 374, 534),
    # Zonder nieuwe prijs: valt af.
    r("Roomboter", 13, UB, 313, 383, 685), r("Rol 500 gram ", 7.5, U, 313, 363, 701), r("6.49", 7.5, UB, 363, 378, 701),
]


class Hanos(unittest.TestCase):
    def test_pagina(self):
        a = hanos.lees_pagina(HANOS)
        self.assertEqual([(x["naam"], x["maat"], x["x"], x["oud"]) for x in a], [
            ("Page Toiletpapier", "Pak 24 rollen", 12.95, 20.75),
            ("Dips Original", "Bak 200 gram", 1.75, None), ("Dips Pompoen", "Bak 200 gram", 1.95, None)])

    def test_looptijd(self):
        self.assertEqual(hanos.looptijd("ACTIES GELDEN VAN 28 DECEMBER TOT EN MET 10 JANUARI 2027"), ("2026-12-28", "2027-01-10"))


class Sligro(unittest.TestCase):
    def test_pagina(self):
        a = sligro.lees_pagina(SLIGRO)
        self.assertEqual([(sligro.naam(x), x["maat"], x["oud"], x["x"]) for x in a], [
            ("SmitVis Vissoep Bouillabaisse", "Emmer 1 kilo", 10.95, 9.99), ("Mascarpone", "Bak 500 gram", 5.39, 4.5)])

    def test_looptijd(self):
        self.assertEqual(sligro.looptijd("NR 17 Geldig van donderdag 3 december t/m donderdag 24 december 2026"), ("2026-12-03", "2026-12-24"))


class Btw(unittest.TestCase):
    def test_tarief(self):
        for naam, maat, c, t in [
            ("Goudse kaas", "Stuk 500 gram", "boodschappen", 9), ("Omo Wasmiddel", "Fles 5 liter", "huishouden", 21),
            ("Brand Pilsener", "Krat 24 x 30 cl", "dranken", 21), ("Heineken 0.0%", "Krat 24 x 30 cl", "dranken", None),
            ("Cattin Muscat", "Fles 75 cl", "boodschappen", None), ("Rode wijnsaus", "Pak 1 liter", "dranken", 9),
            ("Stoofvlees met rode wijn", "Bak 1 kilo", "dranken", 9), ("Koekenpan 24 cm", "Per stuk", "boodschappen", None),
        ]:
            self.assertEqual(btw(naam, maat, c), t, naam)

    def test_actie(self):
        o = actie("Hanos", "Goudse kaas", "Pot 500 gram", 10.0, "2026-12-14", "2026-12-31", oud=12.0)
        self.assertEqual((o["p"], o["o"], o["x"]), (10.9, 13.08, 10.0))
        p = {**o, "x": 11.0}
        self.assertEqual(eenduidig([o, p, None]), [])


if __name__ == "__main__":
    unittest.main()
