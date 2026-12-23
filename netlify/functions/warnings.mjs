// GET /api/warnings: BOM warnings for this coast, checked about every 10 minutes.
import { currentWarnings } from "../lib/bom.mjs";

export default async () => {
  try {
    return new Response(JSON.stringify({ ok: true, at: Date.now(), warnings: await currentWarnings() }), { headers: {
      "content-type": "application/json", "cache-control": "public, max-age=120",
      "netlify-cdn-cache-control": "public, durable, s-maxage=600"
    } });
  } catch (e) {
    console.log("warnings failed", String(e).slice(0, 200));
    return new Response('{"ok":false}', { status: 502, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  }
};
export const config = { path: "/api/warnings" };
