import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))

from overzicht import logboek, maak  # noqa: E402


def pr(nr, login, merged, body="", state="closed"):
    return {"number": nr, "user": {"login": login}, "merged_at": merged, "body": body,
            "title": f"Titel {nr}", "state": state}


J, M = "jero24112026", "nlx-maker"


class Overzicht(unittest.TestCase):
    def setUp(self):
        self.prs = [
            pr(1, J, "2026-12-20T10:00:00Z"),
            pr(2, M, "2026-12-21T22:31:26Z"),
            pr(3, J, "2026-12-22T08:00:00Z", "**In het kort:** Nieuwe winkel.\r\n\r\n## Wat"),
            pr(4, J, "2026-12-22T09:00:00Z", "**In het kort:**\n\n## Wat"),
            pr(5, J, "2026-12-22T09:30:00Z"),
            pr(6, M, None, state="open"),
            pr(7, M, None),
            pr(8, "vreemde", None, state="open"),
        ]
        self.tekst = maak(self.prs, {"5": ""})
        self.martijn, rest = self.tekst.split("## Voor Jelle")
        self.jelle, rest = rest.split("## Nog niet live")
        self.open, self.log = rest.split("## Eerder, om en om")

    def test_alleen_nieuw_sinds_eigen_upload(self):
        self.assertIn("21 dec 2026 23:31", self.martijn)
        self.assertIn("Nieuwe winkel.", self.martijn)
        self.assertNotIn("Titel 1 ", self.martijn)
        self.assertIn("niets nieuws", self.jelle)

    def test_lege_regel_wordt_titel_en_overslaan(self):
        self.assertIn("- Titel 4 (", self.martijn)
        self.assertNotIn("Titel 5", self.tekst)

    def test_open_alleen_van_ons(self):
        self.assertIn("Titel 6", self.open)
        self.assertNotIn("Titel 7", self.tekst)
        self.assertNotIn("Titel 8", self.tekst)

    def test_beurten(self):
        koppen = [r.split(",")[0] for r in self.log.splitlines() if r.startswith("### ")]
        self.assertEqual(koppen, ["### Martijn", "### Jelle", "### Jelle"])
        self.assertNotIn("Nieuwe winkel.", self.log)

    def test_logboek(self):
        log = logboek(self.prs, {"5": ""})
        self.assertEqual([x["nr"] for x in log["live"]], [4, 3, 2, 1])
        self.assertEqual([x["nr"] for x in log["open"]], [6])
        self.assertEqual(log["laatste"], {"Jelle": "2026-12-22T09:30:00Z", "Martijn": "2026-12-21T22:31:26Z"})


if __name__ == "__main__":
    unittest.main()
