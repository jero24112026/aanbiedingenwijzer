"""Vomar: de weekfolder op view.folders.nl/vomar (Publitas).

vomar.nl zelf heeft de acties niet in de pagina, en de tekst van de folder op view.publitas.com staat door elkaar
('159\\n.' voor 1,59). De folder op view.folders.nl/vomar heeft wel per actie een productvlak met titel,
omschrijving, normale prijs ('price') en actieprijs ('discountedPrice').

Streng: alleen vlakken met beide prijzen en een actieprijs onder de normale prijs. Is de normale prijs precies
twee keer de actieprijs, dan is het 1+1 gratis (de folder noemt dan de prijs van twee stuks).
De looptijd staat op de voorpagina: 'Acties zijn geldig van zondag 20 t/m zaterdag 26 december 2026'.
"""
import re

from .common import classify, folder_text, hotspots, norm, num, offer, period, publitas

ROOT = "https://view.folders.nl/vomar/"
CUT = re.compile(r",?\s*(Per stuk van|Prijsvoorbeeld|Keuze uit).*$", re.I)


def fetch():
    base, spreads = publitas(ROOT)
    looptijd = period(folder_text(spreads[:2])) or period(folder_text(spreads))
    if not looptijd:
        raise ValueError("geen looptijd gevonden in de Vomar-folder")
    a, b = looptijd
    out, seen = [], set()
    for spread in spreads:
        for h in hotspots(base, spread):
            for pr in h.get("products") or [] if h.get("type") == "product" else []:
                name = (pr.get("title") or "").strip()
                was, now = num(pr.get("price")), num(pr.get("discountedPrice"))
                if not name or not was or not now or now >= was - 0.004 or norm(name) in seen:
                    continue
                seen.add(norm(name))
                f = CUT.sub("", (pr.get("description") or "").strip()).strip(" .,")
                c = classify(name, "")
                if abs(was - 2 * now) < 0.015:
                    out.append(offer("Vomar", name, f, "1+1 gratis", a, b, c, now / 2, now))
                else:
                    out.append(offer("Vomar", name, f, "Actieprijs", a, b, c, now, was))
    return out
