"""Test van de gelezen Lidl-folder: keuren, omzetten en samenvoegen met lidl.nl."""
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))

from aanbiedingen import lidlfolder as L  # noqa: E402
from aanbiedingen.common import offer  # noqa: E402

TOT = "2027-01-03"
WASA = {"n": "WASA Crackers", "f": "260 g", "p": 0.99, "o": 1.79, "plus": 1, "k": 45, "a": "2026-12-28"}


class Keuren(unittest.TestCase):
    def test_goed(self):
        self.assertEqual(L.fouten(WASA, TOT), [])

    def test_leesfouten(self):
        for anders in ({"p": 0.89}, {"o": 0.79}, {"p": None}, {"a": "2027-01-28"}, {"a": None}, {"n": ""}):
            self.assertTrue(L.fouten(WASA | anders, TOT), anders)

    def test_bestand(self):
        for f in json.loads(L.BESTAND.read_text(encoding="utf-8"))["folders"]:
            for r in f["acties"]:
                self.assertEqual(L.fouten(r, f["tot"]), [], r)

    def test_foute_actie_en_oude_folder_vallen_weg(self):
        data = {"folders": [{"tot": TOT, "acties": [WASA, WASA | {"p": 0.89}]}, {"tot": "2026-12-20", "acties": [WASA]}]}
        with mock.patch.object(L, "today", return_value="2026-12-25"):
            self.assertEqual(len(L.lees(data)), 1)


class Omzetten(unittest.TestCase):
    def test_lidl_plus(self):
        o = L.actie(WASA, TOT)
        self.assertEqual((o["d"], o["p"], o["o"], o["a"], o["b"]), ("Met Lidl Plus: 45% korting", 0.99, 1.79, "2026-12-28", TOT))

    def test_prijs_per_soort_telt_niet_als_prijs(self):
        o = L.actie({"n": "Soep in blik", "f": "800 ml", "p": [0.92, 1.75], "plus": 1, "k": 20, "a": "2026-12-28"}, TOT)
        self.assertNotIn("p", o)
        self.assertEqual(o["f"], "800 ml, 0,92 tot 1,75")

    def test_oude_prijzen_als_reeks(self):
        self.assertEqual(L.actie(WASA | {"o": [1.5, 1.79], "k": None}, TOT)["r"], [1.5, 1.79])


class Samenvoegen(unittest.TestCase):
    def site(self, n, p, d="Met Lidl Plus: 45% korting"):
        return offer("Lidl", n, "", d, "2026-12-24", TOT, "boodschappen", p)

    def test_dubbel_telt_een_keer_met_begin_uit_de_folder(self):
        r = L.voeg_samen([self.site("Wasa knäckebröd", 0.99)], [L.actie(WASA, TOT)])
        self.assertEqual([(o["n"], o["a"]) for o in r], [("Wasa knäckebröd", "2026-12-28")])

    def test_ander_product_of_zonder_lidl_plus_blijft_apart(self):
        for s in (self.site("Hummus", 0.99), self.site("Wasa", 0.89), self.site("Wasa", 0.99, "Actieprijs")):
            self.assertEqual(len(L.voeg_samen([s], [L.actie(WASA, TOT)])), 2)


class Ophalen(unittest.TestCase):
    def haal(self, vandaag, **folders):
        """Welke folder er gekozen wordt; folders is naam -> (eerste dag, laatste dag)."""
        def _json(slug):
            if dagen := folders.get(slug.replace("-", "_")):
                return {"title": "", "offerStartDate": dagen[0], "offerEndDate": dagen[1], "pages": []}
        with tempfile.TemporaryDirectory() as m, mock.patch.object(L, "today", lambda: vandaag), \
                mock.patch.object(L, "_json", _json), mock.patch("builtins.print") as uit:
            L.haal(Path(m))
        return uit.call_args[0][0].split(":")[0]

    def test_week_1_heet_bij_lidl_naar_het_oude_jaar(self):
        self.assertEqual(self.haal("2026-12-31", hah_wk53_2026=("2026-12-28", "2027-01-03"),
                                   hah_wk1_2026=("2027-01-04", "2027-01-10")), "hah-wk1-2026")

    def test_folder_van_vorig_jaar_telt_niet(self):
        self.assertEqual(self.haal("2027-03-04", hah_wk9_2027=("2027-03-01", "2027-03-07"),
                                   hah_wk10_2026=("2026-03-02", "2026-03-08")), "hah-wk9-2027")


if __name__ == "__main__":
    unittest.main()
