// Het weekmenu als agenda. Een agenda-app haalt dit adres zelf op en kan niet inloggen;
// de geheime link (64 tekens) bepaalt daarom wiens weekmenu het is.
import { db } from "../_gedeeld/hulp.ts";
import { tokenUit, weekmenuIcs } from "../_gedeeld/ics.mjs";

Deno.serve(async req => {
  if (req.method !== "GET" && req.method !== "HEAD") return new Response("Niet toegestaan", { status: 405 });
  const token = tokenUit(new URL(req.url).pathname);
  if (!token) return new Response("Niet gevonden", { status: 404 });
  try {
    const rij = (await db(`/rest/v1/agenda?token=eq.${token}&select=tijd,dagen,bijgewerkt`))[0] ?? null;
    return new Response(req.method === "HEAD" ? null : weekmenuIcs(rij), {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'inline; filename="weekmenu.ics"',
        "Cache-Control": "private, no-cache",
        "X-Robots-Tag": "noindex",
      },
    });
  } catch (_e) {
    // Een fout, geen lege agenda: anders verdwijnt het weekmenu bij een storing uit de agenda.
    return new Response("Even niet bereikbaar", { status: 503, headers: { "Retry-After": "600" } });
  }
});
