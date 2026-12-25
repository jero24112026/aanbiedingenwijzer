"""Test van de DekaMarkt-folder: looptijd, één vlak uit de pdf en de terugval in fetch_dekamarkt."""
import datetime as dt
import sys
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))

from aanbiedingen import dekafolder as D, detailresult  # noqa: E402

A, B = "2026-12-29", "2027-01-04"


def lees(*woorden):
    return D.actie(D.vlak(list(woorden)), A, B)


NAAM = [("Heineken", "BoldItalic", 14), ("Krat", "Italic", 9), ("24", "Italic", 9), ("x", "Italic", 9),
        ("30", "Italic", 9), ("cl.", "Italic", 9)]


class Looptijd(unittest.TestCase):
    def test_over_de_jaarwisseling(self):
        self.assertEqual(D.looptijd("DI 29 DEC t/m MA 4 JAN 2027", 53, 2026),
                         (dt.date(2026, 12, 29), dt.date(2027, 1, 4)))

    def test_maand_alleen_bij_het_eind(self):
        self.assertEqual(D.looptijd("VR 18 T/M MA 28 DECEMBER 2026", 52, 2026),
                         (dt.date(2026, 12, 18), dt.date(2026, 12, 28)))

    def test_onbekend_is_een_fout(self):
        with self.assertRaises(ValueError):
            D.looptijd("Fijne feestdagen", 52, 2026)

    def test_jaar_bij_week(self):
        self.assertEqual(D.jaar_van(1, dt.date(2026, 12, 30)), 2027)
        self.assertEqual(D.jaar_van(53, dt.date(2027, 1, 2)), 2026)


class Vlak(unittest.TestCase):
    def test_gewone_prijs(self):
        o = lees(*NAAM, ("per", "Bold", 12), ("krat", "Bold", 12), ("14.", "Bold", 40), ("49", "Bold", 24), ("19.29", "", 10))
        self.assertEqual((o["n"], o["f"], o["d"], o["p"], o["o"], o["a"], o["b"], o["c"]),
                         ("Heineken", "Krat 24 x 30 cl.", "Actieprijs", 14.49, 19.29, A, B, "dranken"))

    def test_twee_voor_met_los_woord_van_de_buren(self):
        o = lees(*NAAM, ("2", "Bold", 12), ("voor", "Bold", 12), ("per", "Bold", 12), ("stuk", "Bold", 12),
                 ("4.", "Bold", 40), ("99", "Bold", 24), ("7.18", "", 10))
        self.assertEqual((o["d"], o["p"], o["o"]), ("2 voor 4,99", 2.495, 3.59))

    def test_een_plus_een_van_tot_is_voor_het_setje(self):
        o = lees(*NAAM, ("Van", "Italic", 9), ("€", "Italic", 9), ("2.00", "Italic", 9), ("tot", "Italic", 9),
                 ("€", "Italic", 9), ("5.00", "Italic", 9), ("1+1", "BoldItalic", 30), ("gratis", "BoldItalic", 20))
        self.assertEqual((o["d"], o["r"]), ("1+1 gratis", [2.0, 5.0]))
        self.assertNotIn("Van", o["f"])

    def test_vanaf_geeft_geen_prijs(self):
        o = lees(*NAAM, ("vanaf", "Bold", 12), ("1.", "Bold", 40), ("49", "Bold", 24))
        self.assertIsNone(o.get("p"))

    def test_twijfel_valt_weg(self):
        self.assertIsNone(lees(*NAAM))  # geen prijs
        self.assertIsNone(lees(*NAAM, ("per", "Bold", 12), ("krat", "Bold", 12), ("14.", "Bold", 40), ("49", "Bold", 24),
                               ("9.99", "", 10)))  # 'van' lager dan de actieprijs
        self.assertIsNone(lees(*NAAM, ("elders", "Italic", 9), ("per", "Bold", 12), ("14.", "Bold", 40), ("49", "Bold", 24)))


class Ophalen(unittest.TestCase):
    NU = {"w": "Dekamarkt", "n": "nu", "a": "2026-12-22"}
    STRAKS = {"w": "Dekamarkt", "n": "straks", "a": A}

    def haal(self, site, folder):
        with mock.patch.object(detailresult, "_dekamarkt", side_effect=[[self.NU], site]), \
             mock.patch.object(detailresult, "today", return_value="2026-12-25"), \
             mock.patch.object(detailresult.dekafolder, "volgende_week", **folder) as f:
            return [o["n"] for o in detailresult.fetch_dekamarkt()], f.called

    def test_site_gaat_voor(self):
        self.assertEqual(self.haal([self.STRAKS], {"return_value": []}), (["nu", "straks"], False))

    def test_lege_site_dan_folder(self):
        self.assertEqual(self.haal([], {"return_value": [self.STRAKS]}), (["nu", "straks"], True))

    def test_fout_in_folder_houdt_deze_week(self):
        self.assertEqual(self.haal([], {"side_effect": ValueError("x")}), (["nu"], True))


if __name__ == "__main__":
    unittest.main()
