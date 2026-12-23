"""Test van de normale prijs per stuk bij acties met meer stuks. Draaien:  python3 -m unittest discover tests"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
from aanbiedingen.common import per_stuk, unit_price  # noqa: E402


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


if __name__ == "__main__":
    unittest.main()
