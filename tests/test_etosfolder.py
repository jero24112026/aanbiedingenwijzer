"""Test van de Etos-folder: looptijd, één vlak lezen en samenvoegen met de acties uit de app."""
import datetime as dt
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))

from aanbiedingen import etosfolder as E  # noqa: E402
from aanbiedingen.common import offer  # noqa: E402

A, B = "2026-12-28", "2027-01-03"


def lees(titel, tekst, link=""):
    """'1+1<47>' is een woord in letters van 47 punten; de rest is klein."""
    ws = [(t.split("<")[0], int(t.split("<")[1][:-1]) if "<" in t else 9) for t in tekst.split()]
    return E.lees_vlak(titel, link, ws, A, B)


class Periode(unittest.TestCase):
    def test_over_de_jaarwisseling(self):
        p = E.periode("Maandag 28 december 2026 t/m zondag 3 januari 2027.", 2026)
        self.assertEqual(p, (dt.date(2026, 12, 28), dt.date(2027, 1, 3)))

    def test_superdeals(self):
        self.assertEqual(E.periode("SUPER ma 28 t/m do 31 dec", 2026), (dt.date(2026, 12, 28), dt.date(2026, 12, 31)))
        self.assertIsNone(E.periode("geldig t/m 2 jaar na aankoop", 2026))


class Vlak(unittest.TestCase):
    def test_een_plus_een(self):
        o = lees("Bekijk Therme", "1+1<58> Therme m.u.v. giftsets en mini’s bijv. Hammam douchegel 200 ml 6. 99 2 stuks 13.98 "
                 "De actieprijs kan variëren per product", "1 + 1 gratis")
        self.assertEqual((o["n"], o["d"], o["f"], o["c"]), ("Therme", "1+1 gratis", "m.u.v. giftsets en mini’s", "drogist"))
        self.assertNotIn("p", o)  # 6.99 is maar een voorbeeld

    def test_aantal_in_de_verpakking_is_geen_actie(self):
        self.assertEqual(lees("Bekijk o.b. tampons", "2+1<35> o.b. tampons bijv. Normal 32 stuks 11. 98 3 stuks 17.97")["d"], "2+1 gratis")

    def test_prijs_per_luier_is_geen_voorbeeldprijs(self):
        self.assertEqual(lees("Bekijk Pampers", "vanaf 0. 20 per luier 1+1<47> Pampers bijv. maat 1 41 stuks 15. 99 2 stuks 31.98")["d"], "1+1 gratis")

    def test_vier_voor_tien(self):
        o = lees("Bekijk Proset styling", "4 stuks 10.<37> 00 Proset styling m.u.v. mini’s 4 stuks 16.76 - 17.16", "4 voor 10,-")
        self.assertEqual((o["d"], o["p"], o["r"]), ("4 voor 10,00", 2.5, [4.19, 4.29]))

    def test_vaste_prijs_en_adviesprijs(self):
        o = lees("Bekijk Amarai", "Amarai per stuk 14.99 per stuk 9.<42> 99")
        self.assertEqual((o["d"], o["p"], o["o"]), ("Actieprijs", 9.99, 14.99))
        self.assertNotIn("o", lees("Bekijk Alien", "per stuk 54.<37> 99 Alien adviesprijs 102.00"))

    def test_tweede_artikel(self):
        o = lees("Bekijk Vichy", "40%<31> korting Vichy bijv. balsem 35. 12 2 stuks 43.90")
        self.assertEqual(o["d"], "2e 40% korting")

    def test_twijfel_valt_weg(self):
        self.assertIsNone(lees("Bekijk Vicks", "Vicks per stuk 4.69 - 13.99"))  # gewone prijs
        self.assertIsNone(lees("Bekijk Lego", "vanaf 6.<68> 99<40> Lego"))
        self.assertIsNone(lees("Bekijk Therme", "1+1<58> Therme", "2 + 2 gratis"))  # link zegt iets anders
        self.assertIsNone(lees("Bekijk DKNY", "25%<32> korting DKNY 8. 99 per stuk 19.99"))  # voorbeeld klopt niet
        self.assertIsNone(lees("", "1+1<58> Therme"))


class Samenvoegen(unittest.TestCase):
    def test_app_en_folder(self):
        def o(n, d="1+1 gratis", f="", p=None):
            return offer("Etos", n, f, d, A, B, "drogist", p)
        app = [o("Therme", p=3.5), o("L'Oréal Paris"), o("Etos lenzen", "2 voor 14,00")]
        folder = [o("Therme", f="m.u.v. mini’s"), o("L'Oréal Paris en Garnier"), o("Oral-B opzetborstels")]
        r = E.voeg_samen(app, folder)
        self.assertEqual([x["n"] for x in r], ["Therme", "Etos lenzen", "L'Oréal Paris en Garnier", "Oral-B opzetborstels"])
        self.assertEqual((r[0]["p"], r[0]["f"]), (3.5, "m.u.v. mini’s"))


if __name__ == "__main__":
    unittest.main()
