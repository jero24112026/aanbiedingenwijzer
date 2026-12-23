"""Test van het zoeken bij Open Food Facts. Draaien:  python3 -m unittest discover tests"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import voeding  # noqa: E402

RIJEN = [
    ["1", "Lemon Curd", "Chivers", "320g"], ["2", "Chivers Lemon curd", "Chivers", "320 g"],
    ["3", "Filet americain", "Jumbo", "150 g"], ["4", "Geraspte kaas", "Geraspte", "150 g"],
    ["5", "Geraspte kaas belegen", "Vergeer", "150 g"], ["6", "Geraspte kaas jong", "Milner", "150 g"],
    ["7", "Jam", "Hero", "300 g"], ["8", "Jam aardbei", "Hero", "300 g"], ["9", "Jam kers", "Hero", "300 g"],
    ["10", "AH Gebakken spekreepjes", "Albert Heijn", "70 g"],
]


class Voeding(unittest.TestCase):
    def setUp(self):
        self.idx = voeding.index(RIJEN)

    def zoek(self, n, f="", w="Dirk", c="boodschappen"):
        return voeding.zoek({"w": w, "n": n, "f": f, "c": c}, self.idx)

    def test_zelfde_product(self):
        self.assertEqual(self.zoek("Chivers Lemon Curd", "Pot 320 gram"), ["1", "2"])
        self.assertEqual(self.zoek("AH Gebakken spekreepjes", w="Albert Heijn"), ["10"])

    def test_liever_niets_dan_verkeerd(self):
        self.assertEqual(self.zoek("Filet americain", "150 g", "Aldi"), [])  # huismerk van een ander
        self.assertEqual(self.zoek("Geraspte kaas", "150 g", "Aldi"), [])  # geen echt merk
        self.assertEqual(self.zoek("Hero jam", "per pot"), [])  # meer smaken
        self.assertEqual(self.zoek("Chivers Lemon Curd", "Alle soorten"), [])
        self.assertEqual(self.zoek("Chivers Lemon Curd", c="drogist"), [])

    def test_gegevens(self):
        a = voeding.lees_product({"nutriscore_grade": "unknown", "allergens_tags": ["en:milk", "en:iets"], "traces_tags": ["en:nuts", "en:milk"]})
        self.assertEqual(a, {"s": "", "a": ["melk"], "t": ["noten"]})
        b = {"s": "d", "a": ["noten"], "t": []}
        self.assertEqual(voeding.samen(["1", "2"], {"1": a, "2": b}), {"s": "d", "a": ["melk", "noten"]})
        self.assertNotIn("s", voeding.samen(["1", "2"], {"1": {**b, "s": "a"}, "2": b}))
        self.assertIsNone(voeding.samen(["3"], {}))


if __name__ == "__main__":
    unittest.main()
