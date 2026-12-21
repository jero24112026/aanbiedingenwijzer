// Het klantportaal van Stripe: opzeggen, ander pakket, betaalgegevens en facturen.
import { antwoord, cors, fout, gebruiker, stripe, stripeKlant, terug } from "../_gedeeld/hulp.ts";

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors(req) });
  try {
    const wie = await gebruiker(req);
    const { terug: adres } = await req.json();
    const klant = await stripeKlant(wie.id);
    if (!klant) return fout(req, "Je hebt nog geen pakket");
    const s = await stripe("/billing_portal/sessions", { customer: klant, return_url: terug(adres) });
    return antwoord(req, { url: s.url });
  } catch (e) {
    return fout(req, (e as Error).message, 500);
  }
});
