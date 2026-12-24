"""Test van data/winkels.json: een winkel die uit staat, wordt niet opgehaald en verdwijnt uit de acties."""
import contextlib
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import producten  # noqa: E402
import update_offers  # noqa: E402
import winkelcheck  # noqa: E402
from aanbiedingen import schakelaar  # noqa: E402


def actie(w, n):
    return {"w": w, "n": n, "f": "", "d": "1+1 gratis", "a": "2000-01-01", "b": "2999-01-01", "c": "boodschappen"}


def lijst(w):
    return [actie(w, f"{w} kaas {i}") for i in range(6)]


class Schakelaar(unittest.TestCase):
    def setUp(self):
        self.map = tempfile.TemporaryDirectory()
        self.addCleanup(self.map.cleanup)
        self.winkels = Path(self.map.name) / "winkels.json"
        self.zet({"Etos": "uit", "Jumbo": "Uit "})
        p = mock.patch.object(schakelaar.lees_uit, "__defaults__", (self.winkels,))
        p.start()
        self.addCleanup(p.stop)

    def zet(self, d):
        self.winkels.write_text(json.dumps(d), encoding="utf-8")

    def test_lezen(self):
        self.zet({"Plus": "aan", "Jumbo": "UIT", "Dirk": "ann"})
        self.assertFalse(schakelaar.staat_uit("Plus"))
        self.assertTrue(schakelaar.staat_uit("jumbo"))
        self.assertTrue(schakelaar.staat_uit("Dirk"))  # tikfout: liever uit
        self.assertFalse(schakelaar.staat_uit("Nieuwe winkel"))

    def test_kapot_bestand_stopt(self):
        self.winkels.write_text("{", encoding="utf-8")
        with self.assertRaises(ValueError):
            schakelaar.staat_uit("Plus")

    def test_ophalen(self):
        pad = Path(self.map.name) / "offers.json"
        oud = lijst("Jumbo") + lijst("Etos") + lijst("Plus")
        pad.write_text(json.dumps({"offers": oud}), encoding="utf-8")
        jumbo = mock.Mock(return_value=lijst("Jumbo"))
        ophalers = [("AH + Etos", ["Albert Heijn", "Etos"], lambda: lijst("Albert Heijn") + lijst("Etos")),
                    ("Jumbo", ["Jumbo"], jumbo)]
        with mock.patch.multiple(update_offers, OFFERS=pad, FETCHERS=ophalers), \
                mock.patch.object(sys, "argv", ["update_offers.py"]), contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(update_offers.main(), 0)
        jumbo.assert_not_called()
        self.assertEqual({o["w"] for o in json.loads(pad.read_text(encoding="utf-8"))["offers"]}, {"Albert Heijn", "Plus"})

    def test_producten(self):
        self.zet({"Albert Heijn": "uit", "Jumbo": "uit"})
        with mock.patch.object(producten, "ah") as ah, mock.patch.object(producten, "jumbo") as jumbo:
            self.assertEqual(producten.acties({"jumbo|x|": ["1", "x", "", 1]}), {})
            self.assertEqual(producten.woorden(), {"albert heijn": {}, "jumbo": {}})
        self.assertEqual((ah.mock_calls, jumbo.mock_calls), ([], []))

    def test_geen_melding(self):
        # Alles uit: dan is er ook geen winkel die 'niets oplevert'.
        namen = [w for _, ws, _ in update_offers.FETCHERS for w in ws] + ["Aldi Frankrijk"]
        self.zet({n: "uit" for n in namen})
        uit = io.StringIO()
        with contextlib.redirect_stdout(uit):
            winkelcheck.main()
        self.assertEqual(uit.getvalue(), "")


if __name__ == "__main__":
    unittest.main()
