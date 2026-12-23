// Gedeelde hulpfuncties voor de serverfuncties. Geen pakketten: alleen fetch naar Stripe en Supabase.
// Geheimen (supabase secrets set): STRIPE_SECRET_KEY en STRIPE_WEBHOOK_SECRET voor betalen,
// APP_URL alleen als de app op een ander adres staat dan hieronder.
const env = (k: string) => {
  const v = Deno.env.get(k);
  if (!v) throw new Error(`${k} ontbreekt`);
  return v;
};
export const APP_URL = () => (Deno.env.get("APP_URL") || "https://jero24112026.github.io/aanbiedingenwijzer").replace(/\/$/, "");

// De sleutels zet Supabase zelf klaar. Nieuwe projecten hebben SUPABASE_SECRET_KEYS en SUPABASE_PUBLISHABLE_KEYS
// (JSON, per naam); de oude namen vervallen in 2027. Een nieuwe sleutel is geen inlogtoken en hoort alleen in apikey.
function sleutel(nieuw: string, oud: string): string {
  try {
    const s = JSON.parse(Deno.env.get(nieuw) || "{}").default;
    if (s) return s;
  } catch (_e) { /* dan de oude */ }
  return env(oud);
}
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
  const geheim = sleutel("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
  const inlog: Record<string, string> = geheim.startsWith("sb_") ? {} : { Authorization: `Bearer ${geheim}` };
  const r = await fetch(`${SUPABASE_URL()}${pad}`, {
    method: methode,
    headers: { apikey: geheim, ...inlog, "Content-Type": "application/json", ...kop },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const tekst = await r.text();
  if (!r.ok) throw new Error(`Database: ${tekst}`);
  return tekst ? JSON.parse(tekst) : null;
}

// Wie belt er? Controleert het inlogtoken bij Supabase.
export async function gebruiker(req: Request): Promise<{ id: string; email: string }> {
  const r = await fetch(`${SUPABASE_URL()}/auth/v1/user`, {
    headers: { apikey: sleutel("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY"), Authorization: req.headers.get("Authorization") ?? "" },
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
