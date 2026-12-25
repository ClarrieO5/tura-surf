// Good-surf alerts.
// GET  /api/alerts -> { key } the public key a phone needs to turn alerts on (made once, kept in Netlify Blobs)
// POST /api/alerts -> { op: "on", id, sub, beach, rider, min, tune, tide, spot } save this phone and send a hello
//                     (spot is only needed for a beach that isn't on the app's own list)
//                     { op: "off", id } forget this phone
import { getStore } from "@netlify/blobs";
import { cleanSpot, known, SIZE, TIDES } from "../../public/model.js";
import { cleanSub, getVapid, send } from "../lib/webpush.mjs";

const MAX_PHONES = 1000;
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export default async req => {
  const store = getStore({ name: "surf-alerts", consistency: "strong" });
  if (req.method === "GET") return json({ ok: true, key: (await getVapid(store)).pub });
  if (req.method !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
  if (!["same-origin", null].includes(req.headers.get("sec-fetch-site"))) return json({ ok: false, error: "wrong site" }, 403);   // only this app may sign phones up
  const text = await req.text(); if (text.length > 5000) return json({ ok: false, error: "too big" }, 413);
  let b; try { b = JSON.parse(text); } catch (e) { return json({ ok: false, error: "bad json" }, 400); }
  if (!b || typeof b.id !== "string" || !/^[A-Za-z0-9_-]{12,40}$/.test(b.id)) return json({ ok: false, error: "bad id" }, 400);
  const k = "sub/" + b.id;
  if (b.op === "off") { await store.delete(k); return json({ ok: true }); }
  if (b.op !== "on") return json({ ok: false, error: "bad op" }, 400);
  const sub = cleanSub(b.sub || {}), spot = known(b.beach) || cleanSpot(b.spot);
  if (!sub || !spot || spot.id !== b.beach || !Object.hasOwn(SIZE, b.rider) || ![4, 6, 8].includes(b.min)) return json({ ok: false, error: "bad request" }, 400);
  if (!(await store.get(k, { type: "json" }))) {
    const { blobs } = await store.list({ prefix: "sub/" });
    if (blobs.length >= MAX_PHONES) return json({ ok: false, error: "full" }, 429);
  }
  const tune = Number.isFinite(b.tune) ? Math.min(1.6, Math.max(.6, b.tune)) : 1;
  const st = await send(sub, { title: "Surf alerts are on", body: `You'll hear at 6 pm if ${spot.name} looks good for tomorrow.`, tag: "hello", url: "./?beach=" + spot.id }, await getVapid(store));
  if (st >= 300) return json({ ok: false, error: "phone not reachable", status: st }, 502);
  await store.setJSON(k, { sub, beach: spot.id, ...(known(spot.id) ? {} : { spot }), rider: b.rider, min: b.min, tune, ...(typeof b.tide === "string" && Object.hasOwn(TIDES, b.tide) ? { tide: b.tide } : {}), at: Date.now() });
  return json({ ok: true });
};
export const config = { path: "/api/alerts", rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] } };
