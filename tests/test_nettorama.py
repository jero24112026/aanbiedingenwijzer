"""Test van het lezen van de folder van Nettorama. Draaien:  python3 -m unittest discover tests"""
import sys
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
from aanbiedingen import nettorama  # noqa: E402

DATUM = "Week 52 - aanbiedingen zijn geldig van maandag 21 december t/m zondag 27 december 2026\n\n"


def r(tekst, x, y, vet=False):
    """Een regel zoals tesseract hem ziet: woorden, plek en dikte van de letters."""
    w = tekst.split()
    return {"woorden": w, "vak": (x, y, x + 9 * len(tekst), y + 20), "dik": [4.0 if vet else 2.0] * len(w)}


def v(prijs, label, x, y):
    return {"vak": (x, y, x + 300, y + 200), "prijs": prijs, "label": label}


def lees(tekst, vakken, regels):
    return {o["n"]: o for o in nettorama.acties([(1, DATUM + tekst, vakken, regels)])}


HEKS = "Heks’nkaas\norigineel\n\nbak 200 gram\n\n2 BA K K E N\n\n3\n\n99\n\n"
SPEK = "Ontbijtspek\nzak 150 gram, OP=OP!\n\nPE R ZAK\n\n1\n\n49\n\n"
R_HEKS = [r("Heks’nkaas", 1000, 100, True), r("origineel", 1000, 128, True), r("bak 200 gram", 1000, 156)]
R_SPEK = [r("Ontbijtspek", 100, 900, True), r("zak 150 gram, OP=OP!", 100, 928)]


class Nettorama(unittest.TestCase):
    def test_acties(self):
        o = lees(HEKS + SPEK, [v(3.99, "ZBAKKEN", 1000, 300), v(1.49, "PERZAK", 400, 700)], R_HEKS + R_SPEK)
        h, s = o["Heks’nkaas origineel"], o["Ontbijtspek"]
        self.assertEqual((h["d"], h["p"], h["f"], h["a"], h["b"]), ("2 voor 3,99", 1.995, "bak 200 gram", "2026-12-21", "2026-12-27"))
        self.assertEqual((s["d"], s["p"], s["f"]), ("Actieprijs", 1.49, "zak 150 gram"))

    def test_prijs_die_niet_in_de_tekst_staat_vervalt(self):
        o = lees(HEKS + SPEK, [v(3.99, "2BAKKEN", 1000, 300), v(7.49, "PERZAK", 400, 700)], R_HEKS + R_SPEK)
        self.assertEqual(list(o), ["Heks’nkaas origineel"])

    def test_label_en_verpakking_moeten_kloppen(self):
        self.assertFalse(nettorama.past("PERZAK", "fles 750 ml"))
        self.assertTrue(nettorama.past("2ZAKKEN", "zak 750 gram"))
        self.assertTrue(nettorama.past("PERSTUK", "fles 750 ml"))

    def test_geen_naam_van_de_buren(self):
        """Is een naam niet teruggevonden, dan mag het vak niet het product ernaast krijgen."""
        tekst = "Rexona deo\nbus 150 ml\n\nSanicur douchegel\n\n2 STU KS\n\n2 STU KS\n\n4\n\n00\n\n5\n\n00"
        o = lees(tekst, [v(4.0, "2STUKS", 300, 1388), v(5.0, "2STUKS", 850, 1388)],
                 [r("Rexona deo", 620, 1608, True), r("bus 150 ml", 620, 1636)])
        self.assertEqual([(q["n"], q["d"]) for q in o.values()], [("Rexona deo", "2 voor 5,00")])

    def test_vanaf_dinsdag(self):
        tekst = HEKS + SPEK + "Verkrijgbaar\nvanaf dinsdag!"
        o = lees(tekst, [v(3.99, "2BAKKEN", 1000, 300), v(1.49, "PERZAK", 400, 700)],
                 R_HEKS + R_SPEK + [r("vanaf dinsdag!", 150, 600)])
        self.assertEqual((o["Ontbijtspek"]["a"], o["Heks’nkaas origineel"]["a"]), ("2026-12-22", "2026-12-21"))

    def test_product_over_de_vouw(self):
        """De tekst staat op pagina 4, de prijs op pagina 5. Alleen koppelen als de aantallen precies kloppen."""
        links = (4, "Gegaarde spareribs\nsweet of spicy", [], [r("Gegaarde spareribs", 1200, 2060, True), r("sweet of spicy", 1200, 2088)])
        rechts = (5, "500 G R A M\n\n3\n\n99", [v(3.99, "500GRAM", 268, 1912)], [])
        voor = (1, DATUM, [], [])
        self.assertEqual([(o["n"], o["p"]) for o in nettorama.acties([voor, links, rechts])], [("Gegaarde spareribs", 3.99)])
        meer = (5, rechts[1], rechts[2] + [v(3.99, "500GRAM", 1384, 300)], [])
        self.assertEqual(nettorama.acties([voor, links, meer]), [])

    def test_vanaf_dinsdag_bij_product_ver_van_zijn_prijs(self):
        tekst = SPEK + "Sneeuwster\nmet advocaat\n\nPER STU K\n\n4\n\n99\n\nvanaf dinsdag\nverkrijgbaar"
        o = lees(tekst, [v(1.49, "PERZAK", 400, 700), v(4.99, "PERSTUK", 1380, 1400)],
                 R_SPEK + [r("Sneeuwster", 685, 1500, True), r("met advocaat", 685, 1528, True), r("vanaf dinsdag", 662, 1200)])
        self.assertEqual((o["Sneeuwster met advocaat"]["a"], o["Ontbijtspek"]["a"]), ("2026-12-22", "2026-12-21"))

    def test_half_brood_en_vaste_bedragen(self):
        self.assertEqual(nettorama.actie("HALFBROOD", 1.69, "500 gram")[2], "500 gram, half brood")
        euros, centen = nettorama.tekstprijzen("099 099 099\n\n125\nl")
        self.assertEqual((euros["0"], centen["99"], euros["1"], centen["25"]), (3, 3, 1, 1))

    def test_twee_folders_tegelijk(self):
        """Rond een wissel gelden er twee folders: een actie die doorloopt komt er één keer in."""
        basis = nettorama.PUBLITAS + "/winkel/"
        def o(n, a, b):
            return {"n": n, "f": "zak 1 kilo", "d": "Actieprijs", "p": 1.0, "a": a, "b": b}
        folders = {basis + "folder-52": [o("Friet", "2026-12-21", "2026-12-27")],
                   basis + "folder-53": [o("Friet", "2026-12-25", "2027-01-03"), o("Mango", "2026-12-25", "2027-01-03")]}
        with mock.patch.object(nettorama, "_folder", folders.get), \
                mock.patch.object(nettorama, "get", lambda u: basis + ("folder-52" if u == nettorama.URL else "folder-53")):
            uit = nettorama.fetch()
        self.assertEqual([(q["n"], q["a"], q["b"]) for q in uit], [("Friet", "2026-12-21", "2027-01-03"), ("Mango", "2026-12-25", "2027-01-03")])

    def test_labels_uit_de_tekst(self):
        t = nettorama.tekstlabels("P E R SC H A A\n\nL\n\nZ\n\nAK 8 STUKS\n\n2 X L F L E SS E\n\n250/400 G R\n\nH E E L B ROO\n\nN E T 2 K I LO")
        self.assertEqual(set(t), {"PERSCHAAL", "ZAK8STUKS", "2XLFLESSEN", "250/400GRAM", "HEELBROOD", "NET2KILO"})

    def test_aantal_of_verpakking(self):
        self.assertEqual(nettorama.actie("4STUKS", 2.5, ""), ("4 voor 2,50", 0.625, ""))
        self.assertEqual(nettorama.actie("6STUKS", 2.5, "doos 6 stuks")[:2], ("Actieprijs", 2.5))
        self.assertEqual(nettorama.actie("100GRAM", 1.99, ""), ("Actieprijs", 1.99, "100 gram"))


if __name__ == "__main__":
    unittest.main()
