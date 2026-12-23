// GET /api/forecast: one shared copy of the forecast, refreshed about every 30 minutes, so the app
// opens fast and stays inside Open-Meteo's free limits however many people use it.
import { goodData, openMeteo } from "../../public/model.js";

export default async () => {
  try {
    const data = await openMeteo({ ms: 7500 });
    if (!goodData(data)) throw new Error("incomplete forecast");
    return new Response(JSON.stringify(data), { headers: {
      "content-type": "application/json",
      "cache-control": "public, max-age=300",
      "netlify-cdn-cache-control": "public, durable, s-maxage=1800, stale-while-revalidate=3600"
    } });
  } catch (e) {
    console.log("forecast failed", String(e).slice(0, 200));
    return new Response('{"error":"forecast unavailable"}', { status: 502, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  }
};
export const config = { path: "/api/forecast" };
