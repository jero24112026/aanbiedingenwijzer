"""Test van het herkennen van onduidelijke producten. Draaien:  python3 -m unittest discover tests"""
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
from aanbiedingen import herken  # noqa: E402
from aanbiedingen.common import classify  # noqa: E402

LEEG = {"merken": {}, "producten": {}, "gezien": []}
WOORDEN = herken.woordenlijst()


def actie(n, f="", c="dranken", t=(), p="", w="Dirk"):
    return herken.bewijs({"w": w, "n": n, "f": f, "c": c}, p, *t)


def soort(*a, herkend=LEEG, **k):
    o = actie(*a, **k)
    twijfel = herken.verwerk([o], herkend, WOORDEN)
    return o.get("s", "?" if twijfel else "")


class Winkel(unittest.TestCase):
    def test_wijn(self):
        self.assertEqual(soort("Tunupa Estate", "Fles 75 cl", t=["groep wijn"]), "wijn")
        self.assertEqual(soort("Terensi", "Fles 75 cl", t=["Terensi Nero d'Avola", "Terensi Syrah"]), "rode wijn")
        self.assertEqual(soort("Montaignan Chardonnay", "Fles 750 ml"), "witte wijn")
        self.assertEqual(soort("Gran Comensal Syrah of Chardonnay", "Fles 750 ml"), "wijn")
        self.assertEqual(soort("Rode wijn uit Spanje", "Fles 750 ml"), "")

    def test_geen_wijn(self):
        for n in ("Merlotsaus", "Witte wijnazijn", "Van Wijngaarden mayonaise"):
            self.assertNotIn("wijn", soort(n, "250 ml", c="boodschappen"), n)
        self.assertNotEqual(classify("Van Wijngaarden mayonaise"), "dranken")

    def test_bier_en_sterk(self):
        self.assertEqual(soort("Hertog Jan", "Krat 24 x 30 cl"), "bier")
        self.assertEqual(soort("Heineken 0.0", "Krat 24 x 30 cl"), "alcoholvrij bier")
        self.assertEqual(soort("Bacardi", "Fles 0,7 liter"), "rum")
        self.assertNotEqual(soort("Bacardi", "Blik 250 ml"), "rum")

    def test_winkel_spreekt_naam_tegen(self):
        self.assertNotIn("wijn", soort("Gallo", "Fles 75 cl", t=["groep frisdranken"]))

    def test_productnamen(self):
        self.assertEqual(soort("Alle Zoefie", c="drogist", t=["x", "Zoefie tandpasta mint", "Zoefie kids tandpasta"]), "tandpasta")


class Herkend(unittest.TestCase):
    def test_merk(self):
        h = {**LEEG, "merken": {"lay s": "chips", "zoefie": ""}}
        self.assertEqual(soort("Alle Lay's", c="boodschappen", herkend=h), "chips")
        self.assertEqual(soort("Zoefie", c="boodschappen", herkend=h), "")
        self.assertEqual(soort("Zoefie", c="boodschappen"), "?")

    def test_antwoord_hoort_bij_plaatje(self):
        h = {**LEEG, "producten": {"dirk|zoefie": {"s": "frisdrank", "c": "dranken", "p": "123"}}}
        self.assertEqual(soort("Zoefie", c="boodschappen", p="https://x/123.jpg", herkend=h), "frisdrank")
        self.assertEqual(soort("Zoefie", c="boodschappen", p="https://x/456.jpg", herkend=h), "?")

    def test_gezien_en_opgeruimd(self):
        o = actie("Zoefie", c="boodschappen")
        self.assertEqual(herken.verwerk([o], {**LEEG, "gezien": ["dirk|zoefie"]}, WOORDEN), [])
        self.assertNotIn("_h", o)

    def test_afdeling_met_spullen(self):
        self.assertEqual(soort("Zoefie", c="boodschappen", t=["Voordeelpakkers"]), "")

    def test_oude_actie_blijft(self):
        o = {"w": "Dirk", "n": "Tunupa Estate", "f": "", "c": "dranken", "s": "wijn"}
        self.assertEqual(herken.verwerk([o], LEEG, WOORDEN), [])
        self.assertEqual(o["s"], "wijn")

    def test_bestand(self):
        h = herken.lees()
        self.assertEqual(set(h), {"merken", "producten", "gezien"})
        cats = {"boodschappen", "dranken", "drogist", "baby", "dier", "huishouden"}
        for k, r in h["producten"].items():
            self.assertRegex(k, r"^[^|]+\|.+")
            self.assertEqual(k, k.lower())
            self.assertTrue(set(r) <= {"s", "c", "p"} and r.get("c", "dier") in cats, k)
        for r in json.loads((herken.DATA / "twijfel.json").read_text(encoding="utf-8"))["producten"]:
            self.assertEqual(set(r), {"w", "n", "f", "c", "t", "p"})


if __name__ == "__main__":
    unittest.main()
