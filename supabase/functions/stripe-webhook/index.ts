// Bericht van Stripe als de functies van een klant veranderen (nieuw pakket, opzeggen,
// mislukte betaling). Zet de functies van die gebruiker in de database gelijk aan Stripe.
// In Stripe: Developers -> Webhooks -> adres van deze functie, met de gebeurtenissen
// entitlements.active_entitlement_summary.updated en customer.deleted.
import { db, stripe } from "../_gedeeld/hulp.ts";

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");

async function echt(raw: string, kop: string | null): Promise<boolean> {
  if (!kop) return false;
  const delen = Object.groupBy(kop.split(",").map(d => d.split("=")), ([k]) => k);
  const t = delen.t?.[0]?.[1];
  const handtekeningen = (delen.v1 ?? []).map(([, v]) => v);
  if (!t || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const sleutel = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(Deno.env.get("STRIPE_WEBHOOK_SECRET")),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const verwacht = hex(await crypto.subtle.sign("HMAC", sleutel, new TextEncoder().encode(`${t}.${raw}`)));
  return handtekeningen.includes(verwacht);
}

async function functiesZetten(klant: string, sleutels: string[]) {
  const rij = await db(`/rest/v1/klanten?stripe_klant=eq.${klant}&select=user_id`);
  const id = rij[0]?.user_id;
  if (!id) return;
  await db(`/rest/v1/functies?user_id=eq.${id}`, "DELETE");
  if (sleutels.length) await db("/rest/v1/functies", "POST", sleutels.map(functie => ({ user_id: id, functie })));
  // Zonder lijst_sync hoort het lijstje niet meer op de server (AVG: niet langer bewaren dan nodig).
  if (!sleutels.includes("lijst_sync")) await db(`/rest/v1/lijstjes?user_id=eq.${id}`, "DELETE");
}

Deno.serve(async req => {
  const raw = await req.text();
  if (!(await echt(raw, req.headers.get("Stripe-Signature")))) return new Response("Ongeldige handtekening", { status: 400 });
  const ev = JSON.parse(raw);
  try {
    if (ev.type === "entitlements.active_entitlement_summary.updated") {
      // De samenvatting bevat er hooguit 10; vraag daarom de volledige lijst op.
      const klant = ev.data.object.customer;
      const lijst = await stripe("/entitlements/active_entitlements", { customer: klant, limit: 100 }, "GET");
      await functiesZetten(klant, lijst.data.map((e: { lookup_key: string }) => e.lookup_key));
    } else if (ev.type === "customer.deleted") {
      await functiesZetten(ev.data.object.id, []);
    }
    return new Response("ok");
  } catch (e) {
    return new Response((e as Error).message, { status: 500 });
  }
});
