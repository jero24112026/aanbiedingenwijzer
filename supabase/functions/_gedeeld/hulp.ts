// Gedeelde hulpfuncties voor de serverfuncties. Geen pakketten: alleen fetch naar Stripe en Supabase.
// Geheimen (supabase secrets set): STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, APP_URL.
const env = (k: string) => {
  const v = Deno.env.get(k);
  if (!v) throw new Error(`${k} ontbreekt`);
  return v;
};
export const APP_URL = () => env("APP_URL").replace(/\/$/, "");
const SUPABASE_URL = () => env("SUPABASE_URL");

export function cors(_req: Request): Record<string, string> {
  const origin = new URL(APP_URL()).origin;
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    Vary: "Origin",
  };
}

export function antwoord(req: Request, data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { ...cors(req), "Content-Type": "application/json" } });
}

export function fout(req: Request, bericht: string, status = 400): Response {
  return antwoord(req, { error: bericht }, status);
}

// Stripe verwacht formuliervelden: { line_items: [{ price: "x" }] } -> line_items[0][price]=x
function plat(obj: Record<string, unknown>, voor = "", uit = new URLSearchParams()): URLSearchParams {
  for (const [k, v] of Object.entries(obj)) {
    const naam = voor ? `${voor}[${k}]` : k;
    if (v == null) continue;
    if (typeof v === "object") plat(v as Record<string, unknown>, naam, uit);
    else uit.append(naam, String(v));
  }
  return uit;
}

export async function stripe(pad: string, params: Record<string, unknown> = {}, methode = "POST") {
  const body = plat(params);
  const url = `https://api.stripe.com/v1${pad}` + (methode === "GET" && [...body].length ? `?${body}` : "");
  const r = await fetch(url, {
    method: methode,
    headers: { Authorization: `Bearer ${env("STRIPE_SECRET_KEY")}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: methode === "GET" ? undefined : body,
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data?.error?.message ?? "Stripe gaf een fout");
  return data;
}

// De database met de service role (alleen op de server, nooit in de app).
export async function db(pad: string, methode = "GET", body?: unknown, kop: Record<string, string> = {}) {
  const sleutel = env("SUPABASE_SERVICE_ROLE_KEY");
  const r = await fetch(`${SUPABASE_URL()}${pad}`, {
    method: methode,
    headers: { apikey: sleutel, Authorization: `Bearer ${sleutel}`, "Content-Type": "application/json", ...kop },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const tekst = await r.text();
  if (!r.ok) throw new Error(`Database: ${tekst}`);
  return tekst ? JSON.parse(tekst) : null;
}

// Wie belt er? Controleert het inlogtoken bij Supabase.
export async function gebruiker(req: Request): Promise<{ id: string; email: string }> {
  const r = await fetch(`${SUPABASE_URL()}/auth/v1/user`, {
    headers: { apikey: env("SUPABASE_ANON_KEY"), Authorization: req.headers.get("Authorization") ?? "" },
  });
  if (!r.ok) throw new Error("Niet ingelogd");
  return await r.json();
}

export async function stripeKlant(id: string): Promise<string | null> {
  const rij = await db(`/rest/v1/klanten?user_id=eq.${id}&select=stripe_klant`);
  return rij[0]?.stripe_klant ?? null;
}

// Alleen terugsturen naar de eigen app, nooit naar een ander adres.
export function terug(adres: unknown): string {
  const app = APP_URL();
  return typeof adres === "string" && adres.startsWith(app) ? adres.split("?")[0] : app + "/";
}
