"""Test voor het adres bij de filialen uit OpenStreetMap."""
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import filialen


class Filialen(unittest.TestCase):
    def test_adres_en_plek(self):
        el = [
            {"lat": 52.1, "lon": 5.1, "tags": {"brand": "Jumbo", "addr:street": "Lange  Straat", "addr:housenumber": "3"}},
            {"center": {"lat": 52.1, "lon": 5.1}, "tags": {"brand": "Jumbo"}},  # zelfde winkel, zonder adres
            {"lat": 52.2, "lon": 5.2, "tags": {"brand": "Jumbo"}},
            {"lat": 52.3, "lon": 5.3, "tags": {"brand": "AH to go", "addr:street": "Stationsplein"}},
        ]
        with tempfile.TemporaryDirectory() as d:
            uit = Path(d) / "f.json"
            with mock.patch.multiple(filialen, UIT=uit, MIN_TOTAAL=1, ophalen=lambda: el), mock.patch.object(sys, "argv", ["x"]):
                self.assertEqual(filialen.main(), 0)
            w = json.loads(uit.read_text(encoding="utf-8"))["winkels"]
        self.assertEqual(w["jumbo"], [[52.1, 5.1, "Lange Straat 3"], [52.2, 5.2]])
        self.assertEqual(w["albert heijn"], [[52.3, 5.3, "AH to go, Stationsplein"]])


if __name__ == "__main__":
    unittest.main()
