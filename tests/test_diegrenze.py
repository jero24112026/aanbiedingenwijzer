"""Test van het lezen van de folder van Die Grenze. Draaien:  python3 -m unittest discover tests"""
import sys
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
from aanbiedingen import diegrenze  # noqa: E402


def r(text, size, x0, x1, top):
    return {"text": text, "size": size, "x0": x0, "x1": x1, "top": top}


VAK = [
    r("Klene Drop*", 19, 189, 285, 392), r("Zout & Salmiak", 10, 204, 286, 410), r("Per stuk €0.29", 10, 220, 286, 423),
    r("120-", 10, 250, 271, 473), r("200gr", 10, 271, 299, 473), r("5 voor", 13, 246, 283, 485),
    r("1.00", 25, 239, 289, 497), r("elders € 3.75", 6.3, 243, 278, 524), r("-73%", 13, 249, 278, 538),
    r("HAK", 19, 520, 559, 392), r("400ml", 10, 535, 560, 473), r("0.79", 25, 511, 562, 497),
]


class DieGrenze(unittest.TestCase):
    def test_vakken(self):
        a, b = diegrenze.parse_page(VAK)
        self.assertEqual((a["name"], a["desc"], a["size"], a["n"], a["price"], a["elders"]),
                         ("Klene Drop", "Zout & Salmiak", "120-200gr", 5, 1.0, 3.75))
        self.assertEqual((b["name"], b["size"], b["n"], b["price"], b["elders"]), ("HAK", "400ml", 1, 0.79, None))
        o = diegrenze.to_offer(a, "2026-12-21", "2027-01-10")
        self.assertEqual((o["p"], o["o"], o["d"]), (0.2, 0.75, "5 voor 1,00 (elders 3,75)"))

    def test_looptijd_over_de_jaarwisseling(self):
        tekst = "geldig van maandag 21 december t/m zondag 10 januari"
        for dag in ("2026-12-21", "2027-01-05"):
            with mock.patch.object(diegrenze, "today", return_value=dag):
                self.assertEqual(diegrenze.period(tekst), ("2026-12-21", "2027-01-10"))


if __name__ == "__main__":
    unittest.main()
