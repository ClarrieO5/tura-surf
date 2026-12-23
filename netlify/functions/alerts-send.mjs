// Checks tomorrow's surf at 6 pm Sydney time and messages the phones whose beach looks good enough.
// Runs at 5 past 7 and 8 UTC because daylight saving moves 6 pm; only one of the two does anything.
import { getStore } from "@netlify/blobs";
import { buildAll, goodData, openMeteo, span, sydneyNow, why, word } from "../../public/model.js";
import { currentWarnings } from "../lib/bom.mjs";
import { getVapid, send } from "../lib/webpush.mjs";

export function messageFor(rec, data, now, tomorrow, surfWarning) {
  const b = buildAll(data, rec.rider, now, { [rec.beach]: rec.tune }).find(x => x.spot.id === rec.beach);
  const d = b && b.days.find(x => x.date === tomorrow), w = d && d.win;
  if (!w || w.out || w.best.rating < rec.min) return null;
  return {
    title: `${b.spot.name} looks ${word(w.best.rating).toLowerCase()} tomorrow`,
    body: `${span(w.best)}, ${w.best.rating.toFixed(1)} out of 10. ${why(w.best, rec.rider, false)}${surfWarning ? " BOM has a surf warning out, so check that first." : ""}`,
    tag: "tomorrow", url: `./?beach=${rec.beach}&date=${tomorrow}`
  };
}
export default async () => {
  const now = sydneyNow(); if (now.hour !== 18) return;
  const store = getStore({ name: "surf-alerts", consistency: "strong" });
  const { blobs } = await store.list({ prefix: "sub/" }); if (!blobs.length) return;
  const [data, warn] = await Promise.all([openMeteo({ ms: 7000, tries: 2 }), currentWarnings().catch(() => [])]);
  if (!goodData(data)) throw new Error("incomplete forecast");
  const vapid = await getVapid(store), surf = warn.some(w => w.surf);
  const tomorrow = new Date(Date.parse(now.date + "T00:00Z") + 864e5).toISOString().slice(0, 10);
  const queue = blobs.map(b => b.key); let sent = 0;
  const worker = async () => {
    for (let key; (key = queue.pop());) try {
      const rec = await store.get(key, { type: "json" }); if (!rec || rec.sent === tomorrow) continue;
      const msg = messageFor(rec, data, now, tomorrow, surf); if (!msg) continue;
      const st = await send(rec.sub, msg, vapid);
      if (st === 404 || st === 410) { await store.delete(key); continue; }
      if (st < 300) { sent++; await store.setJSON(key, { ...rec, sent: tomorrow }); }
    } catch (e) { console.log("alert failed", String(e).slice(0, 200)); }
  };
  await Promise.all(Array.from({ length: 20 }, worker));
  console.log(`sent ${sent} of ${blobs.length}`);
};
export const config = { schedule: "5 7,8 * * *" };
