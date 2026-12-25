// GET /api/sightings?at=-36.87,149.93: whales, dolphins and the bigger sharks people have logged on iNaturalist near a beach in the
// last three months. Only the kind of animal, the day, how far away it was and a link back to the sighting are passed on.
import { apart, inOz } from "../../public/model.js";

const KINDS = { sharks: { taxa: "50874,52301,52302", km: 60 }, whales: { taxa: "152871", km: 80 } };   // white and mako, whaler and tiger sharks; whales and dolphins
const JSONH = { "content-type": "application/json" };
export const tidy = (j, at) => {
  const r = Array.isArray(j.results) ? j.results : [], q = r.find(o => o && o.taxon && o.observed_on && /^https:\/\/www\.inaturalist\.org\/observations\/\d+$/.test(o.uri || ""));
  if (!q) return { n: 0 }; const [lat, lon] = String(q.location || "").split(",").map(Number);
  return { n: Math.max(1, j.total_results | 0), last: { name: String(q.taxon.preferred_common_name || q.taxon.name).slice(0, 60), date: String(q.observed_on).slice(0, 10), km: !q.obscured && Number.isFinite(lat) && Number.isFinite(lon) ? Math.round(apart(at, { lat, lon })) : null, url: q.uri } };
};
export default async req => {
  if (!["same-origin", "none", null].includes(req.headers.get("sec-fetch-site"))) return new Response('{"error":"wrong site"}', { status: 403, headers: JSONH });
  const m = /^(-?\d{1,3}(?:\.\d{1,2})?),(\d{1,3}(?:\.\d{1,2})?)$/.exec(new URL(req.url).searchParams.get("at") || ""), at = m && { lat: +m[1], lon: +m[2] };
  if (!at || !inOz(at.lat, at.lon)) return new Response('{"error":"bad place"}', { status: 400, headers: JSONH });
  const since = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10), out = {};
  try {
    await Promise.all(Object.entries(KINDS).map(async ([k, v]) => {
      const c = new AbortController(), t = setTimeout(() => c.abort(), 8000);
      try {
        const r = await fetch(`https://api.inaturalist.org/v1/observations?taxon_id=${v.taxa}&lat=${at.lat}&lng=${at.lon}&radius=${v.km}&d1=${since}&captive=false&per_page=5&order_by=observed_on&order=desc`, { signal: c.signal, headers: { "user-agent": "SurfNod (https://github.com/ClarrieO5/tura-surf)" } });
        if (!r.ok) throw new Error("HTTP " + r.status); out[k] = { ...tidy(await r.json(), at), within: v.km };
      } finally { clearTimeout(t); }
    }));
    return new Response(JSON.stringify(out), { headers: { ...JSONH, "cache-control": "public, max-age=3600", "netlify-cdn-cache-control": "public, durable, s-maxage=21600, stale-while-revalidate=86400", "netlify-vary": "query=at" } });
  } catch (e) { console.log("sightings failed", String(e).slice(0, 200)); return new Response('{"error":"unavailable"}', { status: 502, headers: { ...JSONH, "cache-control": "no-store" } }); }
};
export const config = { path: "/api/sightings", rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] } };
