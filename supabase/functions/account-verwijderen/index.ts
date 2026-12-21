// Account verwijderen: zegt het abonnement op, verwijdert de klant bij Stripe en het account
// bij Supabase. Functies en lijstje gaan mee (on delete cascade).
import { antwoord, cors, db, fout, gebruiker, stripe, stripeKlant } from "../_gedeeld/hulp.ts";

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors(req) });
  try {
    const wie = await gebruiker(req);
    const klant = await stripeKlant(wie.id);
    if (klant) await stripe(`/customers/${klant}`, {}, "DELETE");
    await db(`/auth/v1/admin/users/${wie.id}`, "DELETE");
    return antwoord(req, { ok: true });
  } catch (e) {
    return fout(req, (e as Error).message, 500);
  }
});
