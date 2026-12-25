"""Hoogvliet: de volgende week staat leeg op de pagina en wordt per afdeling nagehaald."""
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
from aanbiedingen import hoogvliet  # noqa: E402


def product(sku, naam, van, tot):
    return {"sku": sku, "name": naam, "discount_label": "per zak", "discount_label_bottom": "1.99",
            "promotion_meta_data": {"valid_from": van, "valid_to": tot, "prijs": "2.49", "promotie_prijs": "1.99"}}


NU = ("2026-12-15 23:00:00+00", "2026-12-27 22:59:00+00")
STRAKS = ("2026-12-27 23:00:00+00", "2027-01-05 22:59:00+00")
PERIODES = [
    {"weekNr": "2026-51", "validFrom": "2026-12-15T23:00:00Z", "groups": [
        {"slug": "fruit", "name": "Fruit", "itemsLoaded": True, "items": [product("1", "Goudreinetten", *NU)]}]},
    {"weekNr": "2026-53", "validFrom": "2026-12-27T23:00:00Z", "groups": [
        {"slug": "fruit", "name": "Fruit", "itemsLoaded": False, "items": []},
        {"slug": "kapot", "name": "Kapot", "itemsLoaded": False, "items": []}]},
    {"weekNr": "2026", "validFrom": "2026-01-01T00:00:00Z", "groups": [
        {"slug": "kies-en-mix", "name": "Kies en mix", "itemsLoaded": False, "items": []}]},
]


class Hoogvliet(unittest.TestCase):
    def test_volgende_week(self):
        vragen = []

        def get_json(url, data=None, headers=None):
            vraag = json.loads(data)
            vragen.append((vraag["weekNr"], vraag["groupSlug"]))
            if vraag["groupSlug"] == "kapot":
                raise RuntimeError("storing")
            return {"items": [product("1", "Goudreinetten", *STRAKS)]}

        pagina = json.dumps({"props": {"pageProps": {"promotionPeriods": PERIODES}}})
        html = f'<script id="__NEXT_DATA__" type="application/json">{pagina}</script>'
        with patch.object(hoogvliet, "get", return_value=html), patch.object(hoogvliet, "get_json", get_json):
            acties = hoogvliet.fetch()
        # Hetzelfde product in twee weken blijft twee acties; een afdeling met storing stopt de rest niet.
        self.assertEqual([(o["n"], o["a"], o["b"]) for o in acties],
                         [("Goudreinetten", "2026-12-16", "2026-12-27"), ("Goudreinetten", "2026-12-28", "2027-01-05")])
        self.assertEqual(sorted(vragen), [("2026-53", "fruit"), ("2026-53", "kapot")])


if __name__ == "__main__":
    unittest.main()
