"""Test van het lezen van de folder van Vomar. Draaien:  python3 -m unittest discover tests"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
from aanbiedingen import vomar, vomarcheck  # noqa: E402

BOEK, VET, ZWART, ULTRA, PRIJS = "GothamBook", "GothamBold", "GothamBlack", "Gotham-Ultra", "VomarIJmond-Bold"


def t(tekst, font, size, x, y):
    """Een regel tekst als losse letters, zoals ze in de pdf staan."""
    b = 0.55 * size
    return [{"text": c, "font": font, "size": size, "x0": x + i * b, "x1": x + (i + 0.95) * b, "top": y, "bottom": y + size}
            for i, c in enumerate(tekst)]


def vak(x, y, kop, was, prijs):
    """Een prijsvak met de linkerbovenhoek van de grote prijs op x, y. kop: regels van boven naar beneden."""
    s, uit = 60, t(prijs, PRIJS, 60, x, y)
    uit += t(was, BOEK, 10, x + 20, y - 12) if was else []
    hoogte = y - 14
    for r in reversed(kop):
        hoogte -= 24
        uit += t(r, ULTRA if "+" in r else ZWART, 24, x, hoogte)
    return uit


def blok(x, y, naam, *regels):
    uit = t(naam, VET, 11, x, y)
    for i, r in enumerate(regels):
        uit += t(r, BOEK, 8, x, y + 12 + 9 * i)
    return uit


DATUM = t("Acties zijn geldig van zondag 20 t/m zaterdag 26 december 2026", VET, 9, 130, 692)


def lees(*delen):
    return vomar.acties([DATUM + [c for d in delen for c in d]])


class Vomar(unittest.TestCase):
    def test_prijs(self):
        for tekens, bedrag in {"2t": 2.99, "1p": 1.79, "2k": 2.50, "8l": 8.59, "4d": 4.19, "2f": 2.29, "1n": 1.69, "1h": 1.39, "2a": 2.0,
                               "3r": 3.89, "1FN": 1.50, "1DP": 1.32, "1GR": 1.64, "1ET": 1.46, "1IR": 1.84, "1GV": 1.68, "12JW": 12.99,
                               "5.-": 5.0, "11.99": 11.99, "2x": None, "t": None, "1Jt": None, "2": None, "4.9": None}.items():
            self.assertEqual(vomar.prijs(t(tekens, PRIJS, 60, 100, 100)), bedrag, tekens)
        self.assertEqual(vomar.prijs(t("12", PRIJS, 50, 100, 100) + t(".", PRIJS, 40, 154, 105) + t("67", PRIJS, 34, 156, 100)), 12.67)

    def test_acties(self):
        o = lees(vak(180, 200, ["2PAKKEN"], "6.58", "5.-"), blok(40, 210, "Koffie", "Pak 250 gram"),
                 vak(450, 200, ["1+1", "GRATIS"], "4.58", "2f"),
                 blok(300, 200, "Vers Sap", "Alle soorten 500 ml.", "Per stuk van 2.19 tot 2.65", "Prijsvoorbeeld: Sinaas"),
                 vak(180, 500, ["PER PAK"], "2.29 - 3.95", "1p"), blok(40, 510, "Vlokken", "Pak 200 gram"),
                 vak(450, 500, ["25%", "KORTING"], "8.00", "6.00"), blok(330, 510, "Kaas", "Stuk 400 gram"))
        x = {q["n"]: q for q in o}
        self.assertEqual((x["Koffie"]["d"], x["Koffie"]["p"], x["Koffie"]["o"]), ("2 voor 5,00", 2.5, 3.29))
        self.assertEqual((x["Vers Sap"]["d"], x["Vers Sap"]["r"], "p" in x["Vers Sap"]), ("1+1 gratis", [2.19, 2.65], False))
        self.assertEqual((x["Vlokken"]["p"], x["Vlokken"]["r"], x["Vlokken"]["f"]), (1.79, [2.29, 3.95], "Pak 200 gram"))
        self.assertEqual((x["Kaas"]["d"], x["Kaas"]["p"], x["Kaas"]["o"]), ("25% korting", 6.0, 8.0))
        self.assertEqual({(q["a"], q["b"]) for q in o}, {("2026-12-20", "2026-12-26")})

    def _fout(self, *delen):
        goed = [d for i in range(4) for d in (vak(180, 100 + 140 * i, ["PER PAK"], "3.99", "2t"), blok(40, 110 + 140 * i, f"Product{'abcd'[i]}"))]
        namen = [q["n"] for q in lees(*goed, *delen)]
        self.assertEqual(len([n for n in namen if n.startswith("Product")]), 4)
        return [n for n in namen if not n.startswith("Product")]

    def test_weglaten_bij_twijfel(self):
        b = blok(330, 210, "Kaas", "Stuk 400 gram")
        self.assertEqual(self._fout(vak(450, 200, ["PER STUK"], "8.59", "5t"), b), ["Kaas"])
        for reden, v in {"25% klopt niet": vak(450, 200, ["25%", "KORTING"], "8.00", "5.00"), "1+1 klopt niet": vak(450, 200, ["1+1", "GRATIS"], "4.58", "2t"),
                         "andere maat": vak(450, 200, ["500GRAM"], "8.59", "5t"), "onbekend teken": vak(450, 200, ["PER STUK"], "8.59", "5x"),
                         "duurder dan normaal": vak(450, 200, ["PER STUK"], "4.59", "5t"), "onbekende kop": vak(450, 200, ["TWEEDE"], "8.59", "5t")}.items():
            self.assertEqual(self._fout(v, b), [], reden)
        # twee producten even ver van het vak
        self.assertEqual(self._fout(vak(450, 200, ["PER STUK"], "8.59", "5t"), blok(380, 190, "Kaas"), blok(380, 230, "Worst")), [])

    def test_verpakking_of_aantal(self):
        self.assertEqual(vomar.actie({"blok": {"naam": "Appels", "oms": "Schaal 6 stuks", "label": ""}, "prijs": 2.99, "was": [3.89], "kop": "6STUKS"})[2:4], ("Actieprijs", 2.99))
        self.assertEqual(vomar.actie({"blok": {"naam": "Hamburgers", "oms": "Pak 6 stuks. Per 540 gram", "label": ""}, "prijs": 5.99, "was": [6.42], "kop": "6STUKS"})[2:5], ("Actieprijs", 5.99, [6.42]))
        kies = {"naam": "Kies & Mix", "oms": "Keuze uit: • Meloen • Tomaten 500 gram • Avocado's schaal 2 stuks", "label": ""}
        self.assertEqual(vomar.actie({"blok": kies, "prijs": 4.0, "was": [4.38, 5.98], "kop": "2STUKS"})[2:5], ("2 voor 4,00", 2.0, [2.19, 2.99]))
        with self.assertRaises(ValueError):  # een pak van 2, of 2 pakken?
            vomar.actie({"blok": {"naam": "Pasteitjes", "oms": "Pak 2 stuks", "label": ""}, "prijs": 4.0, "was": [], "kop": "2STUKS"})

    def test_voucher_en_dagknaller(self):
        v = lees(t("Activeer jouw vouchers in de Vomar-app.", ZWART, 17, 100, 660), vak(450, 200, ["2stuks"], "4.18", "2k"), blok(300, 210, "Cola", "Fles 1 liter"))
        self.assertEqual((v[0]["d"], v[0]["p"]), ("Met KIK-voucher: 2 voor 2,50", 1.25))
        d = lees(t("Alle scherpe dagacties komen", VET, 17, 30, 60), vak(450, 200, ["PER KILO"], "", "0t"), blok(300, 210, "Bananen"))
        self.assertEqual((d[0]["d"], d[0]["a"], d[0]["b"]), ("Actieprijs (alleen donderdag)", "2026-12-24", "2026-12-24"))

    def test_voucher_geldt_alleen_voor_het_eigen_vak(self):
        o = lees(t("Met geactiveerde voucher", BOEK, 6, 100, 660), vak(180, 200, ["Per pak"], "3.29", "2j"), blok(40, 210, "Camembert", "Pak 200 gram"),
                 vak(450, 200, ["1KILO"], "8.95", "5t"), blok(330, 210, "Gehakt", "Per kilo"))
        self.assertEqual({q["n"]: q["d"] for q in o}, {"Camembert": "Met KIK-voucher", "Gehakt": "Actieprijs"})

    def test_alleen_op_bepaalde_dagen(self):
        kaas = vak(450, 200, ["PER STUK"], "8.59", "5t"), blok(330, 210, "Kaas", "Stuk 400 gram")
        def dag(*kop):
            return [(q["d"], q["a"], q["b"]) for q in lees(*kop, *kaas)]
        self.assertEqual(dag(t("Alléén op donderdag, vrijdag & zaterdag!", ZWART, 11, 30, 40)),
                         [("Actieprijs (alleen donderdag t/m zaterdag)", "2026-12-24", "2026-12-26")])
        self.assertEqual(dag(t("Alléén", "Verveine-Regular", 21, 30, 20), t("Zaterdag", ZWART, 16, 30, 45), t("26", ZWART, 20, 30, 65)),
                         [("Actieprijs (alleen zaterdag)", "2026-12-26", "2026-12-26")])
        goed = dag()
        self.assertEqual(goed, [("Actieprijs", "2026-12-20", "2026-12-26")])
        with self.assertRaises(ValueError):  # wel 'alléén', maar geen dag te lezen: liever geen actie
            dag(t("Alléén deze dagen", ZWART, 16, 30, 40))

    def test_cijfers_naast_de_doorgestreepte_prijs(self):
        o = lees(vak(180, 200, ["PER PAK"], "3.84", "1t"), blok(40, 176, "Papier", "Alle soorten 38"), vak(450, 200, ["PER PAK"], "3.99", "2t"), blok(330, 210, "Soep"))
        self.assertEqual([q["o"] for q in o if q["n"] == "Papier"], [3.84])

    def test_naam_in_twee_delen(self):
        o = lees(vak(180, 200, ["PER STUK"], "3.99", "2t"), blok(40, 190, "Vifit", "Alle soorten"), t("400 ml", BOEK, 8, 40, 219), t("of Chocomel", VET, 11, 40, 228))
        self.assertEqual([q["n"] for q in o], ["Vifit of Chocomel"])

    def test_vergelijking_met_andere_winkels(self):
        self.assertEqual(self._fout(vak(450, 200, ["VOMAR"], "", "2j"), blok(330, 210, "Sugar Snaps")), [])

    def test_onbekende_voorwaarden(self):
        def kaas(*kop, k="PER STUK", naam="Kaas", oms="Stuk 400 gram"):
            goed = [d for i in range(4) for d in (vak(180, 100 + 140 * i, [k], "3.99", "2t"), blok(40, 110 + 140 * i, f"Product{'abcd'[i]}"))]
            try:
                return len(lees(*kop, *goed, vak(450, 200, [k], "8.59", "5t"), blok(330, 210, naam, oms)))
            except ValueError:
                return 0
        self.assertEqual(kaas(), 5)
        self.assertEqual(kaas(t("Weekendacties!", ZWART, 16, 30, 40)), 0)      # welke dagen?
        self.assertEqual(kaas(t("Alles op vrijdag", ZWART, 16, 30, 40)), 0)
        self.assertEqual(kaas(k="Per stuk"), 0)                                # vouchervak zonder het woord voucher
        self.assertEqual(kaas(t("KIK Voucher", ULTRA, 30, 30, 20)), 0)         # en andersom
        self.assertEqual(kaas(oms="Geldig bij 3 dozen"), 4)
        self.assertEqual(kaas(naam="Kaas of"), 4)

    def test_per_zak_van_tot(self):
        v = {"prijs": 3.99, "was": [7.98], "kop": "1+1 GRATIS"}
        a = vomar.actie({"blok": {"naam": "Snacks", "oms": "Alle soorten. Per zak van 3.99 tot 5.45", "label": ""}, **v})
        self.assertEqual((a[1], a[4]), ("Alle soorten", [3.99, 5.45]))
        a = vomar.actie({"blok": {"naam": "Kaas", "oms": "Per 435 gram van 3.99 tot 5.45", "label": ""}, **v})
        self.assertEqual((a[1], a[4]), ("Per 435 gram", [3.99, 5.45]))

    def test_vergelijken_met_vomar_nl(self):
        lijst = [{"description": n, "brand": b, "contents": c, "unit": e, "price": p} for n, b, c, e, p in [
            ("Remia Satesaus", "Remia", "325", "gram", 2.15), ("Olijven Knoflook", None, "130", "gram", 1.99), ("Bier Krat", "Bavo", "7200", "ml", 18.0),
            ("Bavo Bier", "Bavo", "300", "ml", 1.0)]]
        w = vomarcheck.Winkel(lijst)
        def o(n, f, was):
            return {"n": n, "f": f, **({"r": was} if isinstance(was, list) else {"o": was})}
        self.assertIs(w.oordeel(o("Remia Satésaus", "Bak 325 gram", 2.15)), True)
        self.assertIs(w.oordeel(o("Remia Satésaus", "Bak 325 gram", [2.09, 2.15])), True)
        self.assertIs(w.oordeel(o("Remia Satésaus", "Bak 325 gram", 2.35)), True)       # prijs net veranderd
        self.assertIs(w.oordeel(o("Remia Satésaus", "Bak 325 gram", 8.99)), False)      # prijs van een ander product
        self.assertIs(w.oordeel(o("Olijven Knoflook", "Bak 400 gram", 3.49)), None)     # andere verpakking
        self.assertIs(w.oordeel(o("Bavo Bier", "Krat 24 flesjes à 30 cl", 18.5)), None)
        self.assertIs(w.oordeel(o("Speculaasstaaf", "300 gram", 3.49)), None)
        goed = [o("Remia Satésaus", "Bak 325 gram", 2.15)] * 6
        self.assertEqual(len(vomarcheck.controleer(goed + [o("Remia Satésaus", "Bak 325 gram", 8.99)], lijst)), 6)
        with self.assertRaises(ValueError):  # te veel prijzen fout: de folder is verkeerd gelezen
            vomarcheck.controleer(goed + [o("Remia Satésaus", "Bak 325 gram", 8.99)] * 4, lijst)

    def test_looptijd(self):
        def lt(s):
            return tuple(d.isoformat() for d in vomar.looptijd("Acties zijn geldig van " + s))
        self.assertEqual(lt("zondag 20 t/m zaterdag 26 december 2026"), ("2026-12-20", "2026-12-26"))
        self.assertEqual(lt("zondag 27 december t/m zaterdag 2 januari 2027"), ("2026-12-27", "2027-01-02"))
        with self.assertRaises(ValueError):
            lt("zondag 20 t/m zaterdag 26")

    def test_andere_opmaak_stopt(self):
        with self.assertRaises(ValueError):
            lees(vak(180, 200, ["PER PAK"], "3.99", "2t"), vak(450, 200, ["PER PAK"], "3.99", "2t"))


if __name__ == "__main__":
    unittest.main()
