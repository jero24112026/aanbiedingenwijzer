// De pakketten zoals ze in Stripe staan: naam, prijs en de functies die erin zitten.
// Martijn beheert dit in het Stripe-dashboard; de app toont het hier zonder codewijziging.
import { antwoord, cors, fout, stripe } from "../_gedeeld/hulp.ts";

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors(req) });
  if (!Deno.env.get("STRIPE_SECRET_KEY")) return antwoord(req, []); // betalen staat nog niet aan
  try {
    const prijzen = await stripe("/prices", { active: true, type: "recurring", limit: 20, expand: ["data.product"] }, "GET");
    const lijst = [];
    for (const p of prijzen.data) {
      if (!p.product?.active) continue;
      const f = await stripe(`/products/${p.product.id}/features`, { limit: 50 }, "GET");
      lijst.push({
        prijs: p.id,
        naam: p.product.name,
        bedrag: p.unit_amount,
        interval: p.recurring.interval,
        functies: f.data.map((x: { entitlement_feature: { name: string } }) => x.entitlement_feature.name),
      });
    }
    lijst.sort((a, b) => a.bedrag - b.bedrag);
    return antwoord(req, lijst);
  } catch (e) {
    return fout(req, (e as Error).message, 500);
  }
});
