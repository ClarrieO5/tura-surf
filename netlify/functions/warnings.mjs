// GET /api/warnings?st=NSW: that state's BOM warnings, checked about every 10 minutes. The app keeps the ones near the beach.
import { currentWarnings, hasFeed } from "../lib/bom.mjs";

export default async req => {
  const st = new URL(req.url).searchParams.get("st") || "NSW";
  if (!hasFeed(st)) return new Response('{"ok":false}', { status: 400, headers: { "content-type": "application/json" } });
  try {
    return new Response(JSON.stringify({ ok: true, at: Date.now(), st, warnings: await currentWarnings(st) }), { headers: {
      "content-type": "application/json", "cache-control": "public, max-age=120",
      "netlify-cdn-cache-control": "public, durable, s-maxage=600", "netlify-vary": "query=st"
    } });
  } catch (e) {
    console.log("warnings failed", st, String(e).slice(0, 200));
    return new Response('{"ok":false}', { status: 502, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  }
};
export const config = { path: "/api/warnings" };
