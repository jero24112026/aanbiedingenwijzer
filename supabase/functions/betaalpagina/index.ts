// Maakt een betaalpagina van Stripe voor het gekozen pakket en geeft het adres terug.
import { antwoord, cors, db, fout, gebruiker, stripe, stripeKlant, terug } from "../_gedeeld/hulp.ts";

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors(req) });
  try {
    const wie = await gebruiker(req);
    const { prijs, terug: adres } = await req.json();
    if (typeof prijs !== "string" || !prijs.startsWith("price_")) return fout(req, "Onbekend pakket");
    let klant = await stripeKlant(wie.id);
    if (!klant) {
      klant = (await stripe("/customers", { email: wie.email, metadata: { user_id: wie.id } })).id;
      await db("/rest/v1/klanten", "POST", { user_id: wie.id, stripe_klant: klant });
    }
    // Heeft iemand al een abonnement, dan wisselt hij van pakket in het klantportaal.
    const abo = await stripe("/subscriptions", { customer: klant, status: "active", limit: 1 }, "GET");
    if (abo.data.length) {
      const portaal = await stripe("/billing_portal/sessions", { customer: klant, return_url: terug(adres) });
      return antwoord(req, { url: portaal.url });
    }
    const sessie = await stripe("/checkout/sessions", {
      mode: "subscription",
      customer: klant,
      client_reference_id: wie.id,
      line_items: [{ price: prijs, quantity: 1 }],
      success_url: terug(adres) + "?betaald=1",
      cancel_url: terug(adres),
      locale: "nl",
    });
    return antwoord(req, { url: sessie.url });
  } catch (e) {
    return fout(req, (e as Error).message, 500);
  }
});
