// At 6 pm by each beach's own clock, checks tomorrow's surf and messages the phones whose beach looks good enough.
// Runs every half hour from 7.05 to 10.35 UTC, which covers 6 pm from Hobart to Perth, daylight saving or not.
import { getStore } from "@netlify/blobs";
import { affects, buildAll, cleanSpot, goodData, known, nowIn, openMeteo, span, tropics, why, word } from "../../public/model.js";
import { currentWarnings, feedOn } from "../lib/bom.mjs";
import { getVapid, send } from "../lib/webpush.mjs";

export const nextDay = d => new Date(Date.parse(d + "T00:00Z") + 864e5).toISOString().slice(0, 10);
export function messageFor(rec, spot, data, tomorrow, surfWarning, clockIn) {   // surfWarning: true, false, or null when BOM's list can't be seen
  const b = buildAll(data, rec.rider, { [spot.id]: rec.tune }, clockIn, { tide: { [spot.id]: rec.tide } }).find(x => x.spot.id === spot.id);
  const d = b && b.days.find(x => x.date === tomorrow), w = d && d.win;
  if (!w || w.out || w.best.rating < rec.min) return null;
  const crocs = tropics(spot, +tomorrow.slice(5, 7) - 1).some(t => t.kind === "croc");
  return {
    title: `${spot.name} looks ${word(w.best.rating).toLowerCase()} tomorrow`,
    body: `${span(w.best)}, ${w.best.rating.toFixed(1)} out of 10. ${why(w.best, rec.rider, false)}${surfWarning ? " BOM has a surf warning out, so check that first." : surfWarning === null ? " Check BOM's warnings before you go." : ""}${crocs ? " Croc country: only get in at a marked safe swimming area." : ""}`,
    tag: "tomorrow", url: `./?beach=${spot.id}&date=${tomorrow}`
  };
}
export default async () => {
  const store = getStore({ name: "surf-alerts", consistency: "strong" });
  const { blobs } = await store.list({ prefix: "sub/" }); if (!blobs.length) return;
  const crew = async (list, n, job) => { const q = [...list]; await Promise.all(Array.from({ length: n }, async () => { for (let x; (x = q.pop()) !== undefined;) try { await job(x); } catch (e) { console.log("alert failed", String(e).slice(0, 200)); } })); };
  const due = [];
  await crew(blobs, 20, async ({ key }) => {
    const rec = await store.get(key, { type: "json" }), spot = rec && (known(rec.beach) || cleanSpot(rec.spot)); if (!spot) return;
    const now = nowIn(spot.tz), tomorrow = nextDay(now.date);
    if (now.hour === 18 && now.min < 30 && rec.sent !== tomorrow) due.push({ key, rec, spot, tomorrow });
  });
  if (!due.length) return;
  const vapid = await getVapid(store), warn = {}, spots = [...new Map(due.map(q => [q.spot.id, q.spot])).values()], groups = []; let sent = 0;
  for (let i = 0; i < spots.length; i += 30) groups.push(spots.slice(i, i + 30));
  await crew(new Set(spots.map(s => s.st)), 7, async st => { warn[st] = null; if (feedOn()) warn[st] = await currentWarnings(st); });
  await crew(groups, 3, async g => {
    const data = { ...await openMeteo(g, { ms: 7000, tries: 2 }), spots: g }; if (!goodData(data)) throw new Error("incomplete forecast");
    await crew(due.filter(q => g.some(s => s.id === q.spot.id)), 20, async ({ key, rec, spot, tomorrow }) => {
      const msg = messageFor(rec, spot, data, tomorrow, warn[spot.st] && warn[spot.st].some(w => w.surf && affects(w, spot))); if (!msg) return;
      const code = await send(rec.sub, msg, vapid);
      if (code === 404 || code === 410) { await store.delete(key); return; }
      if (code < 300) { sent++; await store.setJSON(key, { ...rec, sent: tomorrow }); }
    });
  });
  console.log(`sent ${sent} of ${due.length} due, ${blobs.length} in all`);
};
export const config = { schedule: "5,35 7-10 * * *" };
