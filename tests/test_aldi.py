"""Test van de merknamen van Aldi. Draaien:  python3 -m unittest discover tests"""
import sys
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
from aanbiedingen import aldi  # noqa: E402
from aanbiedingen.common import SPULLEN, norm  # noqa: E402


def item(naam, merk, p):
    return {"name": naam, "brandName": merk, "salesUnit": "370 g", "promotionPrices": [
        {"validFromLocalDate": "2026-12-28", "validUntilLocalDate": "2027-01-03", "priceValue": p}]}


class Aldi(unittest.TestCase):
    def namen(self, *items):
        data = [dict(enumerate(items)), {}]
        with mock.patch.object(aldi, "get", return_value=""), mock.patch.object(aldi, "_offers_data", side_effect=data):
            return [o["n"] for o in aldi.fetch()]

    def test_merk_achter_de_naam(self):
        self.assertEqual(self.namen(item("Chips", "LAY'S", 1.89), item("Shampoo", "HEAD & SHOULDERS", 2.79),
                                    item("Radler", "AMSTEL OF HEINEKEN", 2.99)),
                         ["Chips (Lay's)", "Shampoo (Head & Shoulders)", "Radler (Amstel of Heineken)"])

    def test_huismerk_of_geen_merk(self):
        self.assertEqual(self.namen(item("Skyr", "MILSANI", 1.19), item("Speciaalbier", "SCHULTENBRäU", 1.0),
                                    item("Citroenen", None, 0.99), item("Heinz ketchup", "HEINZ", 1.99)),
                         ["Skyr", "Speciaalbier", "Citroenen", "Heinz ketchup"])

    def test_kleding_gaat_eruit(self):
        self.assertEqual(self.namen(item("Jeans", "UP2FASHION", 9.99), item("Snoep", "KATJA", 1.99)), ["Snoep (Katja)"])

    def test_airfryersnack_is_geen_apparaat(self):
        self.assertIsNone(SPULLEN.search(norm("Mora Oven & Airfryer mini frikandellen")))
        self.assertIsNotNone(SPULLEN.search(norm("Philips airfryer XXL")))


if __name__ == "__main__":
    unittest.main()
