// GET /api/forecast?b=lat,lon,sealat,sealon_lat,lon,...: the forecast for up to 12 beaches in Australia.
// Everyone asking for the same beaches shares one copy, refreshed about every 30 minutes, so the app opens fast
// and stays inside Open-Meteo's free limits.
import { goodData, openMeteo, readQuery } from "../../public/model.js";

const no = (status, error) => new Response(JSON.stringify({ error }), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
export default async req => {
  if (!["same-origin", "none", null].includes(req.headers.get("sec-fetch-site"))) return no(403, "wrong site");
  const q = new URL(req.url).searchParams.get("b") || "", spots = q.length < 600 ? readQuery(q) : null;
  if (!spots) return no(400, "bad beaches");
  try {
    const data = await openMeteo(spots, { ms: 7500 });
    if (!goodData(data, spots)) throw new Error("incomplete forecast");
    return new Response(JSON.stringify(data), { headers: {
      "content-type": "application/json",
      "cache-control": "public, max-age=300",
      "netlify-cdn-cache-control": "public, durable, s-maxage=1800, stale-while-revalidate=3600", "netlify-vary": "query=b"
    } });
  } catch (e) {
    console.log("forecast failed", String(e).slice(0, 200));
    return no(502, "forecast unavailable");
  }
};
export const config = { path: "/api/forecast", rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ["ip", "domain"] } };
