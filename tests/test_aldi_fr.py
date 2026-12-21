"""Test van de Franse prijslabels en afdelingen van Aldi. Draaien:  python3 -m unittest discover tests"""
import sys
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
from aanbiedingen import aldi_fr  # noqa: E402


def item(naam, merk, afdeling, label, p, was=None, ids=()):
    return {"name": naam, "brandName": merk, "salesUnit": "500G", "categoryIDs": list(ids),
            "hierarchicalCategories": {"lvl0": [afdeling]} if afdeling else None,
            "promotionPrices": [{"validFromLocalDate": "2026-12-22", "validUntilLocalDate": "2026-12-28", "priceValue": p,
                                 "priceTagLabels": {"promoText1": label}, "strikePrice": {"strikePriceValue": was} if was else None}]}


class AldiFrankrijk(unittest.TestCase):
    def test_labels(self):
        self.assertEqual(aldi_fr._actie("-50% SUR LE 2ÈME", 3.0, 6.0), ("50% korting op de 2e", 4.5, 6.0))
        self.assertEqual(aldi_fr._actie("3+1 OFFERT", 0.34, 0.45)[0], "3+1 gratis")
        self.assertEqual(aldi_fr._actie("-0.7€", 6.29, 6.99)[0], "€0,70 korting")
        self.assertEqual(aldi_fr._actie(None, 1.29, None), ("Folderprijs", 1.29, None))

    def test_alleen_boodschappen(self):
        items = {"1": item("POMMES", None, None, None, 1.29, ids=["42-fruits-et-legumes-frais"]),
                 "2": item("BIÈRE BLONDE", "1664®", "Bières, vins et spiritueux", "-20%", 4.0, 5.0),
                 "3": item("PARKA", "UP 2 FASHION®", None, None, 15, ids=["86-vetements-et-accessoires"]),
                 "4": item("SAUTEUSE", "CROFTON®", "Entretien et nettoyage", None, 12.99)}
        with mock.patch.object(aldi_fr, "get", return_value=""), mock.patch.object(aldi_fr, "_offers_data", return_value=items):
            out = aldi_fr.fetch()
        self.assertEqual([(o["n"], o["d"], o["c"]) for o in out],
                         [("Pommes", "Folderprijs", "boodschappen"), ("Bière blonde (1664)", "20% korting", "dranken")])


if __name__ == "__main__":
    unittest.main()
