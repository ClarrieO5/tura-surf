// GET /api/warnings?st=NSW: that state's BOM warnings, checked about every 10 minutes. The app keeps the ones near the beach.
// Switched off until BOM allows it (see lib/bom.mjs). While it is off the app links to BOM's own page.
import { currentWarnings, feedOn, hasFeed } from "../lib/bom.mjs";

export default async req => {
  const st = new URL(req.url).searchParams.get("st") || "NSW";
  if (!hasFeed(st)) return new Response('{"ok":false}', { status: 400, headers: { "content-type": "application/json" } });
  if (!feedOn()) return new Response('{"ok":true,"off":true,"warnings":[]}', { headers: { "content-type": "application/json", "cache-control": "public, max-age=600" } });
  try {
    return new Response(JSON.stringify({ ok: true, at: Date.now(), st, warnings: await currentWarnings(st) }), { headers: {
      "content-type": "application/json", "cache-control": "public, max-age=120",
      "netlify-cdn-cache-control": "public, durable, s-maxage=600", "netlify-vary": "query=st"
    } });
  } catch (e) {
    const why = [e.name === "AbortError" ? "timed out" : e.message, e.cause && (e.cause.code || e.cause.message)].filter(Boolean).join(", ").slice(0, 300);
    console.log("warnings failed", st, why);
    return new Response(JSON.stringify({ ok: false, why }), { status: 502, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  }
};
export const config = { path: "/api/warnings" };
