// Beaches, ratings, sharks and whales. Used by the app and by the evening alerts.
import LIST from './beaches.js';
/* ---------- the Sapphire Coast, set by hand from Beachsafe's descriptions ----------
   sea   = offshore point used for waves, tide and water temperature
   face  = compass direction the beach looks out to
   open  = how much swell gets in from N, NE, E, SE, S, SW, W, NW (0 to 1).
           Change these to tune a beach. Other well-known beaches are in beaches.js, and coast.js works out the rest. */
const SPOTS = [
  { id: 'camel', name: 'Camel Rock', place: 'Bermagui', lat: -36.380, lon: 150.070, sea: [-36.375, 150.208], face: 100, open: [.30, .75, .88, .88, .65, .20, .05, .08], patrol: 1, hazard: 6, url: 'https://beachsafe.org.au/beach/nsw/bega-valley/bermagui/haywards' },
  { id: 'cuttagee', name: 'Cuttagee', place: 'Near Bermagui', lat: -36.490, lon: 150.055, sea: [-36.458, 150.208], face: 85, open: [.35, .80, .85, .75, .50, .15, .05, .10], river: 'Cuttagee Lake', hazard: 6, url: 'https://beachsafe.org.au/beach/nsw/bega-valley/cuttagee/cuttagee' },
  { id: 'tathra', name: 'Tathra', place: 'Tathra', lat: -36.725, lon: 149.980, sea: [-36.708, 150.042], face: 85, open: [.35, .80, .85, .75, .45, .15, .05, .10], river: 'the Bega River', patrol: 1, hazard: 6, learn: 1, url: 'https://beachsafe.org.au/beach/nsw/bega-valley/tathra/tathra' },
  { id: 'ntura', name: 'North Tura', place: 'Tura Beach', lat: -36.850, lon: 149.940, sea: [-36.875, 150.125], face: 88, open: [.35, .80, .88, .80, .55, .18, .05, .10], url: 'https://www.beachsafe.org.au/beach/nsw/bega-valley/bournda/north-tura' },
  { id: 'tura', name: 'Tura Beach', place: 'Tura Beach', lat: -36.870, lon: 149.930, sea: [-36.875, 150.125], face: 115, open: [.25, .60, .85, .88, .65, .22, .05, .06], hazard: 6, url: 'https://beachsafe.org.au/beach/nsw/bega-valley/tura-beach/tura-short-point' },
  { id: 'short', name: 'Short Point', place: 'Merimbula', lat: -36.888, lon: 149.930, sea: [-36.875, 150.125], face: 90, open: [.35, .82, .88, .75, .45, .15, .05, .10], river: 'Back Lake', patrol: 1, hazard: 6, url: 'https://beachsafe.org.au/beach/nsw/bega-valley/tura-beach/tura-short-point' },
  { id: 'main', name: 'Main Beach', place: 'Merimbula', lat: -36.900, lon: 149.905, sea: [-36.875, 150.125], face: 120, open: [.15, .45, .75, .85, .65, .20, .05, .05], river: 'the Merimbula Lake inlet', patrol: 1, hazard: 6, learn: 1, url: 'https://beachsafe.org.au/beach/nsw/bega-valley/merimbula/merimbula' },
  { id: 'pambula', name: 'Pambula', place: 'Pambula Beach', lat: -36.940, lon: 149.908, sea: [-36.958, 150.125], face: 72, open: [.35, .78, .75, .50, .30, .10, .05, .10], river: 'the Pambula River', patrol: 1, hazard: 5, learn: 1, url: 'https://www.beachsafe.org.au/beach/nsw/bega-valley/pambula-beach/pambula' },
  { id: 'aslings', name: 'Aslings', place: 'Eden', lat: -37.055, lon: 149.908, sea: [-37.042, 150.125], face: 112, open: [.10, .30, .45, .75, .60, .20, .05, .05], river: 'Lake Curalo', patrol: 1, hazard: 5, url: 'https://www.beachsafe.org.au/beach/nsw/bega-valley/eden/aslings' }
];
/* ---------- which state a bit of coast is in, and its clock ---------- */
const CITY = { NSW: 'Sydney', VIC: 'Melbourne', QLD: 'Brisbane', SA: 'Adelaide', WA: 'Perth', TAS: 'Hobart', NT: 'Darwin' };
const STATES = { NSW: 'New South Wales', VIC: 'Victoria', QLD: 'Queensland', SA: 'South Australia', WA: 'Western Australia', TAS: 'Tasmania', NT: 'Northern Territory' };
function dress(s) {
  const { lat, lon } = s, howe = lon > 155;
  const st = s.st || (howe ? 'NSW' : lon < 129 ? 'WA' : lon < 138 && lat > -26 ? 'NT' : lat > -28.165 || (lat > -28.172 && lon < 153.549) ? 'QLD' : lon < 140.966 ? 'SA' : lat < -39.2 ? 'TAS' : lat < -37.505 ? 'VIC' : 'NSW');
  return { ...s, st, tz: 'Australia/' + (howe ? 'Lord_Howe' : CITY[st]), city: howe ? 'Lord Howe Island' : CITY[st] };
}
const KNOWN = [...SPOTS, ...LIST.map(([id, name, place, st, lat, lon, face, open, sea, popular]) => ({ id, name, place, st, lat, lon, face, open, sea, popular }))].map(dress);
const BY_ID = new Map(KNOWN.map(s => [s.id, s])), known = id => BY_ID.get(id) || null;
const apart = (a, b) => Math.hypot((a.lat - b.lat) * 110.9, (a.lon - b.lon) * 111.32 * Math.cos((a.lat + b.lat) / 2 * Math.PI / 180));   // km
const near = (spot, km, n) => KNOWN.filter(s => s.id !== spot.id).map(s => [apart(s, spot), s]).filter(q => q[0] <= km).sort((a, b) => a[0] - b[0]).slice(0, n).map(q => q[1]);
/* A beach from a phone, a link or the alerts list. Anything odd is refused. A picked beach's id holds its position and direction. */
const inOz = (lat, lon) => num(lat) && num(lon) && lat > -45 && lat < -8.5 && lon > 112 && lon < 160;
const pickedId = s => `at_${Math.round(s.lat * 1e3)}_${Math.round(s.lon * 1e3)}_${Math.round(s.face)}`;
const readId = id => { const m = /^at_(-\d{4,5})_(\d{6})_(\d{1,3})$/.exec(String(id)); return m && inOz(m[1] / 1e3, m[2] / 1e3) && +m[3] < 360 ? { lat: m[1] / 1e3, lon: m[2] / 1e3, face: +m[3] } : null; };
const label = (s, or) => Array.from(String(s || '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} '’().,&/-]/gu, ' ').replace(/\s+/g, ' ').trim()).slice(0, 40).join('').trim() || or;
function cleanSpot(o) {
  if (!o || typeof o !== 'object') return null;
  if (known(o.id)) return known(o.id);
  const at = readId(o.id), sea = o.sea; if (!at || !Array.isArray(sea) || !inOz(sea[0], sea[1]) || apart(at, { lat: sea[0], lon: sea[1] }) > 30) return null;
  if (!Array.isArray(o.open) || o.open.length !== 8 || !o.open.every(v => num(v) && v >= 0 && v <= 1)) return null;
  return dress({ id: pickedId(at), name: label(o.name, 'My beach'), place: label(o.place, ''), ...at, open: o.open.map(Number), sea: [sea[0], sea[1]], picked: 1 });
}
const LEVEL = ['Very low', 'Low', 'Medium', 'High', 'Very high'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/* ---------- maths ---------- */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const num = v => typeof v === 'number' && isFinite(v);
const rad = d => d * Math.PI / 180;
const angle = (a, b) => { const d = Math.abs(((a - b) % 360 + 360) % 360); return d > 180 ? 360 - d : d; };
function curve(pts, x) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
  }
  return pts[pts.length - 1][1];
}
function openness(spot, dir) {
  const p = ((dir % 360) + 360) % 360 / 45, i = Math.floor(p) % 8, f = p - Math.floor(p);
  return spot.open[i] * (1 - f) + spot.open[(i + 1) % 8] * f;
}
/* Offshore swell to breaking height at the beach (Komar and Gaughan, 1973), after the shelter above */
function beachWave(spot, parts) {
  let e = 0, et = 0;
  for (const [h, t, d] of parts) if (num(h) && num(t) && num(d)) { const v = (h * openness(spot, d)) ** 2; e += v; et += v * t; }
  if (!e) return { face: 0, period: 0 };
  const period = et / e;
  return { face: 0.39 * Math.pow(9.81, 0.2) * Math.pow(period * e, 0.4), period };
}
/* ---------- the score ----------
   Four things multiplied together, so one bad thing can't hide behind three good ones: size, power (the gap between waves), wind and tide.
   Every curve slides, so a small change in the forecast never makes the score jump. Storms are the one exception. */
const SIZE = {
  beginner: [[.2, 0], [.35, .35], [.5, .8], [.65, 1], [1.05, 1], [1.3, .74], [1.6, .42], [1.8, .22], [2.1, .08], [2.4, 0]],
  confident: [[.3, 0], [.5, .1], [.8, .42], [1.1, .8], [1.35, 1], [2.2, 1], [2.8, .82], [3.5, .46], [4, .2], [5, 0]]
};
const POWER = {   // seconds between waves
  beginner: [[3, .25], [4, .36], [5, .5], [6, .66], [7, .78], [8, .87], [10, .96], [12, 1]],
  confident: [[3, .15], [4, .25], [5, .38], [6, .52], [7, .65], [8, .76], [10, .91], [12, 1]]
};
const MESS = {    // how much wind is roughing up the waves, in km/h: all of it when it is off the sea, almost none when it is off the land
  beginner: [[5, 1], [10, .78], [15, .58], [20, .40], [25, .26], [30, .15], [40, .05]],
  confident: [[5, 1], [10, .76], [15, .54], [20, .35], [25, .21], [30, .12], [40, .04]]
};
const GUST = {    // too gusty to be safe or any fun, whichever way it blows
  beginner: [[28, 1], [36, .72], [42, .42], [45, .22], [55, .1], [65, .03]],
  confident: [[42, 1], [50, .72], [56, .42], [60, .2], [75, .05]]
};
const TIDES = { low: .12, mid: .5, high: .88 };
function windInfo(spot, speed, gust, from) {
  const eff = Math.max(speed, (num(gust) ? gust : speed) * 0.65);
  const off = Math.cos(rad(angle(from, spot.face + 180)));       // 1 = straight off the land, -1 = straight off the sea
  const mess = eff * Math.pow((1 - off) / 2, 0.8) + Math.max(0, eff - 24) * 0.6;
  const kind = off > 0.5 ? 'offshore' : off < -0.5 ? 'onshore' : 'cross-shore';
  return { score: clamp(1 - (mess - 4) / 24, 0.05, 1), kind, off, mess };
}
/* tide: 'low', 'mid' or 'high' if someone who knows the beach has said which it likes. Otherwise mid, which suits most sandy beaches. */
function rate(h, rider, tidePos, tide) {
  const size = curve(SIZE[rider], h.face), power = curve(POWER[rider], h.period);
  const wind = curve(MESS[rider], h.mess) * curve(GUST[rider], num(h.gust) ? h.gust : h.wind);
  const wet = num(tidePos) ? 1 - (TIDES[tide] === undefined ? .16 : .30) * Math.pow(Math.min(1, Math.abs(tidePos - (TIDES[tide] ?? .5)) / .5), 1.5) : .94;
  let r = 10 * size * power * wind * wet, danger = '';
  if (h.storm) { danger = 'Thunderstorm risk'; r = Math.min(r, 1); }
  else if (h.gust >= 60) { danger = 'Dangerous wind'; r = Math.min(r, 1); }
  else if (h.warned) { danger = 'Surf warning'; r = Math.min(r, rider === 'beginner' ? 1 : 3); }
  else if (rider === 'beginner' && h.gust >= 45) { danger = 'Too windy for beginners'; r = Math.min(r, 2); }
  else if (h.face >= (rider === 'beginner' ? 1.8 : 4)) { danger = rider === 'beginner' ? 'Too big for beginners' : 'Dangerously big'; r = Math.min(r, 2); }
  return { r: Math.round(r * 10) / 10, danger, parts: { size, power, wind, tide: wet } };
}

/* ---------- words ---------- */
const word = r => r < 2 ? 'Skip it' : r < 4 ? 'Poor' : r < 6 ? 'Rideable' : r < 8.5 ? 'Fun' : 'Cracking';
const sizeWord = m => m < .2 ? 'Flat' : m < .35 ? 'Ankle high' : m < .55 ? 'Knee high' : m < .8 ? 'Thigh high' : m < 1.05 ? 'Waist high' : m < 1.35 ? 'Chest high' : m < 1.6 ? 'Shoulder high' : m < 1.9 ? 'Head high' : m < 2.6 ? 'Overhead' : m < 3.4 ? 'Well overhead' : 'Double overhead';
const compass = d => ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(((d % 360) + 360) % 360 / 45) % 8];
const metres = m => m.toFixed(1) + ' m';
const clock = h => { h = ((h % 24) + 24) % 24; return h === 0 ? 'midnight' : h === 12 ? 'noon' : (h % 12) + (h < 12 ? ' am' : ' pm'); };
const clockMin = f => { let m = Math.round(f * 60 / 10) * 10; const h = Math.floor(m / 60) % 24; m %= 60; return (h % 12 || 12) + '.' + String(m).padStart(2, '0') + (h < 12 ? ' am' : ' pm'); };
const shortSpan = w => { const a = clock(w.from), b = clock(w.to), m = /^(\d+) ([ap]m)$/; const x = a.match(m), y = b.match(m); return x && y && x[2] === y[2] ? `${x[1]}–${b}` : `${a}–${b}`; };
const span = w => clock(w.from) + ' to ' + clock(w.to);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const wetsuit = t => t >= 22 ? 'Boardies are fine' : t >= 19 ? 'Springsuit or thin wettie' : t >= 16 ? '3/2 mm steamer' : '4/3 mm steamer';
const suit = t => t >= 22 ? 'Boardies' : t >= 19 ? 'Springsuit' : t >= 16 ? 'Steamer' : 'Thick steamer';
const uvWord = u => u < 3 ? 'Low' : u < 6 ? 'Moderate' : u < 8 ? 'High' : u < 11 ? 'Very high' : 'Extreme';
const gapWord = p => p < 7 ? 'Short, weak' : p < 10 ? 'Medium' : 'Long, strong';
const windWord = k => k === 'offshore' ? 'Off the land' : k === 'onshore' ? 'Off the sea' : 'Side-on';
const tier = r => r < 2 ? 1 : r < 4 ? 2 : r < 6 ? 3 : r < 8.5 ? 4 : 5;

/* ---------- turn the forecast into days ---------- */
function nowIn(tz) {
  const s = new Date().toLocaleString('sv-SE', { timeZone: tz });
  return { date: s.slice(0, 10), hour: +s.slice(11, 13), min: +s.slice(14, 16) };
}
const dayOf = date => { const [y, m, d] = date.split('-').map(Number); return { name: DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()], d, m: m - 1 }; };
const hm = iso => +iso.slice(11, 13) + +iso.slice(14, 16) / 60;

function buildSpot(spot, sea, wx, rider, tune = 1, { tide, warned = () => false } = {}) {
  const S = sea.hourly, W = wx.hourly, at = new Map(W.time.map((t, i) => [t, i])), days = [];
  const rain24 = i => { let s = 0; for (let k = Math.max(0, i - 24); k < i; k++) s += W.precipitation[k] || 0; return s; };
  const dates = [...new Set(S.time.map(t => t.slice(0, 10)))];
  for (const date of dates) {
    const di = wx.daily.time.indexOf(date); if (di < 0) continue;
    const rise = hm(wx.daily.sunrise[di]), set = hm(wx.daily.sunset[di]);
    const all = [];
    S.time.forEach((t, i) => {
      if (t.slice(0, 10) !== date) return;
      const w = at.get(t); if (w === undefined) return;
      const swell = num(S.swell_wave_height[i]);
      const parts = swell ? [
        [S.swell_wave_height[i], S.swell_wave_period[i], S.swell_wave_direction[i]],
        [S.secondary_swell_wave_height[i], S.secondary_swell_wave_period[i], S.secondary_swell_wave_direction[i]],
        [S.wind_wave_height[i], S.wind_wave_period[i], S.wind_wave_direction[i]]
      ] : [[S.wave_height[i], S.wave_period[i], S.wave_direction[i]]];
      const ok = num(S.wave_height[i]) && num(W.wind_speed_10m[w]) && num(W.wind_direction_10m[w]);
      const hour = +t.slice(11, 13);
      const h = { hour, ok, tide: S.sea_level_height_msl[i], sst: S.sea_surface_temperature[i], sea: S.wave_height[i], seaDir: S.wave_direction[i], air: W.temperature_2m[w], rain: W.precipitation[w], rain24: rain24(w), code: W.weather_code[w] || 0, wind: W.wind_speed_10m[w], gust: W.wind_gusts_10m[w], from: W.wind_direction_10m[w], uv: W.uv_index[w] };
      if (ok) { Object.assign(h, beachWave(spot, parts)); h.face *= tune; const wi = windInfo(spot, h.wind, h.gust, h.from); h.windScore = wi.score; h.kind = wi.kind; h.off = wi.off; h.mess = wi.mess; h.warned = warned(spot, date); }
      all.push(h);
    });
    const lv = all.map(h => h.tide).filter(num), lo = Math.min(...lv), hi = Math.max(...lv);
    all.forEach((h, i) => { h.storm = [i - 1, i, i + 1].some(k => all[k] && all[k].code >= 95); });
    for (const h of all) h.tidePos = hi > lo && num(h.tide) ? (h.tide - lo) / (hi - lo) : NaN;
    for (const h of all) if (h.ok) Object.assign(h, (({ r, danger, parts }) => ({ rating: r, danger, parts }))(rate(h, rider, h.tidePos, tide)));
    const light = all.filter(h => h.ok && h.hour >= Math.floor(rise) && h.hour <= Math.floor(set));
    if (light.length < 6) continue;
    days.push({ date, rise, set, all, light, tides: tideTurns(all) });
  }
  return days;
}
function tideTurns(all) {
  const out = [];
  for (let i = 1; i < all.length - 1; i++) {
    const a = all[i - 1].tide, b = all[i].tide, c = all[i + 1].tide;
    if (![a, b, c].every(num)) continue;
    const high = b >= a && b > c, low = b <= a && b < c; if (!high && !low) continue;
    const den = a - 2 * b + c;
    out.push({ high, t: all[i].hour + (den ? 0.5 * (a - c) / den : 0) });
  }
  return out;
}
/* Best and worst runs of 2 to 4 hours. Leaves out the hour after sunrise and the hour before sunset,
   because SharkSmart says to stay out of the water at dawn and dusk. */
function windows(day, fromHour) {
  const core = day.light.filter(h => h.hour >= Math.ceil(day.rise + 1) && h.hour + 1 <= day.set - 1 && h.hour >= (fromHour || 0));
  if (!core.length) return null;
  const mean = a => a.reduce((s, h) => s + h.rating, 0) / a.length;
  // The best run is judged on its worst hour, so a good hour right before a storm never wins.
  const pick = (sign, skip) => {
    const free = h => !skip || !skip.includes(h);
    let n = Math.min(2, core.length), bi = -1, bv = -1e9;
    for (; n > 0 && bi < 0; n--) for (let i = 0; i + n <= core.length; i++) {
      const c = core.slice(i, i + n); if (!c.every(free)) continue;
      const v = Math.min(...c.map(h => sign * h.rating)) + sign * mean(c) * .01;
      if (v > bv + 1e-9) { bv = v; bi = i; }
    }
    if (bi < 0) return null;
    let a = bi, b = bi + n + 1;
    while (b - a < 4) {
      const m = mean(core.slice(a, b)), L = a > 0 && free(core[a - 1]) ? core[a - 1].rating : null, R = b < core.length && free(core[b]) ? core[b].rating : null;
      const okL = L !== null && Math.abs(L - m) <= .5, okR = R !== null && Math.abs(R - m) <= .5;
      if (!okL && !okR) break;
      if (okL && (!okR || sign * L > sign * R)) a--; else b++;
    }
    const hs = core.slice(a, b);
    return { from: hs[0].hour, to: hs[hs.length - 1].hour + 1, rating: (sign > 0 ? Math.max : Math.min)(...hs.map(h => h.rating)), hs };
  };
  let best = pick(1), worst = pick(-1, best.hs);
  if (fromHour) {   // part way through the day's best window: stay with it while what is left is still about the best going
    const day0 = windows(day, 0), b = day0 && !day0.out && day0.best, left = b ? b.hs.filter(h => h.hour >= fromHour) : [];
    if (left.length && left.length < b.hs.length && !left.some(h => h.danger) && mean(left) >= best.rating - .3) { const w = pick(-1, b.hs); if (!w || b.rating >= w.rating) { best = b; worst = w; } }
  }
  const big = core.reduce((a, h) => h.face > a.face ? h : a);
  const rs = core.map(h => h.rating), flat = !worst || Math.max(...rs) - Math.min(...rs) < 0.8, out = best.hs.some(h => h.danger);   // no safe two-hour run
  if (out) best.rating = Math.min(...best.hs.map(h => h.rating));
  return { best, worst, big, flat, out };
}
function why(w, rider, bad) {
  const avg = k => w.hs.reduce((s, h) => s + h[k], 0) / w.hs.length;
  const face = avg('face'), wind = Math.round(avg('wind')), mid = w.hs[Math.floor(w.hs.length / 2)];
  const danger = w.hs.find(h => h.danger), gust = Math.round(Math.max(...w.hs.map(h => h.gust || 0)));
  if (danger) return danger.danger + (/wind/.test(danger.danger) ? `, gusts to ${gust} km/h.` : danger.danger === 'Thunderstorm risk' ? '. Stay out of the water.' : `, about ${metres(face)}.`);
  const size = sizeWord(face);
  const shifts = w.hs.some(h => h.kind !== mid.kind);
  const windy = wind <= 7 ? 'Hardly any wind.' : shifts ? `${wind} km/h wind that changes direction.` : mid.kind === 'offshore' ? `${wind} km/h wind off the land keeps it ${avg('windScore') > .7 ? 'clean' : 'clean but gusty'}.` : mid.kind === 'onshore' ? `${wind} km/h wind off the sea ${wind > 14 ? 'makes it choppy' : 'adds a bit of chop'}.` : `${wind} km/h wind across the beach.`;
  if (face < .35) return `${size}, too small to do much.`;
  if (bad && rider === 'beginner' && face > 1.4) return `${size} waves, a lot for a beginner. ${windy}`;
  return `${size} waves. ${windy}`;
}

/* the same in a few words, for the screen */
function shortWhy(w) {
  const bad = w.hs.find(h => h.danger); if (bad) return bad.danger;
  const avg = k => w.hs.reduce((s, h) => s + h[k], 0) / w.hs.length, q = avg('windScore');
  return `${sizeWord(avg('face'))}, ${avg('wind') <= 7 ? 'hardly any wind' : q > .75 ? 'clean' : q > .45 ? 'a bit bumpy' : 'choppy'}`;
}

/* ---------- what the waves are doing ----------
   A guess from wave size, the gap between waves, wind and tide. It can't see the sandbanks. The sea floor is taken as a steepish
   beach face with a flat shelf in front of it, so big waves and low tides break further out, and small ones at high tide on the sand.
   Low tide and long gaps make waves dump; wind off the sea makes them crumble (Surf Life Saving, healthdirect). */
const WAVES = {
  flat: ['Barely a ripple', 'Tiny waves lapping at the sand.', 'flat, a lake'],
  chop: ['Wind chop', 'Messy little peaks breaking all over the place.', 'blown out, slop'],
  storm: ['Big messy surf', 'Rough, windblown waves breaking far out and all over the place.', 'victory at sea, a washing machine', 'Stay out of this one.'],
  surge: ['Surging waves', 'They slide up the sand without really breaking, then suck back out.', 'surges', 'They can knock you off your feet.'],
  lap: ['Little shore rollers', 'Small waves folding over gently at the edge.', 'ankle slappers'],
  shore: ['Shore dumpers', 'Crashing straight onto the sand.', 'shore break, shorey', 'Don’t bodysurf these. They can hurt your neck.'],
  crumble: ['Crumblers', 'Soft waves that crumble from the top and roll in slowly.', 'mush, spilling waves'],
  roll: ['Rollers', 'Steady waves that fold over and roll in to the beach.', 'spilling waves'],
  dump: ['Dumpers', 'Breaking hard and all at once onto shallow sandbanks.', 'closeouts, plunging waves', 'Don’t bodysurf these. They can hurt your neck.'],
  barrel: ['Barrels', 'Hollow waves that curl right over and throw out in front.', 'tubes, kegs', 'They break hard in shallow water.'],
  big: ['Big sets out the back', 'Crashing far out, then long lines of white water rolling in.', 'bombs, clean-up sets', 'Strong ones. Not a day for beginners.']
};
function breaking(h) {
  const H = h.face, T = h.period || 7, p = num(h.tidePos) ? h.tidePos : .5, off = num(h.off) ? h.off : 0;
  const hol = clamp(.42 + .36 * (clamp((T - 6) / 6, 0, 1) * 2 - 1) + .55 * off * clamp((h.wind - 3) / 18, 0, 1) + .36 * (.5 - p), 0, 1);   // 1 = hollow and hard, 0 = crumbles
  const deep = H / .78, edge = .35 + p, onSand = deep <= edge, out = onSand ? deep / .08 : edge / .08 + (deep - edge) / .022;   // roughly how many metres out it breaks
  const kind = H < .2 ? 'flat' : h.windScore < .45 && (T < 8 || off < -.3) ? (H >= 1.6 ? 'storm' : 'chop') : onSand ? (T >= 9 && H < .5 ? 'surge' : H >= .55 || (hol >= .5 && H >= .4) ? 'shore' : 'lap')
    : H >= 1.9 ? 'big' : hol >= .6 ? (off > .3 && h.wind >= 8 && H >= .9 ? 'barrel' : 'dump') : hol < .36 ? 'crumble' : 'roll';
  const [name, does, aka, care = ''] = WAVES[kind];
  return { kind, hol, name, does, aka, care, pos: clamp(out / 125, 0, 1), where: kind === 'flat' || onSand ? 'right on the shore' : out < 35 ? 'close to shore' : out < 80 ? 'a fair way out' : 'far out' };
}

/* ---------- sharks and whales ---------- */
const SHARK_INFO = {
  NSW: ['See live shark alerts', 'https://www.sharksmart.nsw.gov.au/shark-activity'], WA: ['See live shark alerts', 'https://www.sharksmart.com.au/'],
  QLD: ['Read the shark safety tips', 'https://www.dpi.qld.gov.au/news-media/campaigns/sharksmart/education/tips'], VIC: ['Read the shark safety tips', 'https://vfa.vic.gov.au/education/shark-smart/featured'],
  SA: ['Read the shark safety tips', 'https://pir.sa.gov.au/reducing-shark-risks']
};
const sharkInfo = spot => SHARK_INFO[spot.st] || ['Check this beach on Beachsafe', 'https://beachsafe.org.au/'];
function shark(spot, h, day, month) {
  const reasons = []; let n = 2;
  if (h.hour < day.rise + 1 || h.hour + 1 > day.set - 1) { n++; reasons.push('It is close to sunrise or sunset, when some sharks are more active.'); }
  if (spot.st === 'NSW' && month >= 4 && month <= 10) { n++; reasons.push('May to November is when white sharks are more common along NSW.'); }
  const bulls = ['NSW', 'QLD', 'NT', 'WA'].includes(spot.st), hot = num(h.sst) && Math.round(h.sst) >= 20, warm = bulls && hot && (month >= 9 || month <= 4 || spot.lat > -28.2);
  if (warm) { n++; reasons.push('The water is about 20° or warmer, which suits bull sharks.'); }
  const wet = h.rain24 >= 10;
  if (wet) { n++; reasons.push(`About ${Math.round(h.rain24)} mm of rain in the last day can make the water murky.`); }
  if (spot.river && (wet || warm)) { n++; reasons.push(`This beach is next to ${spot.river}, and river mouths attract sharks.`); }
  n = Math.min(5, n);
  if (!reasons.length) reasons.push(hot ? 'Daylight and no heavy rain.' : 'Daylight, no heavy rain, and the water is under 20°.');
  return { n, label: ['', '', 'Low, never zero', 'Medium', 'High', 'Very high'][n], reasons };
}
/* Whale season by stretch of coast, January to December, 0 (very low) to 4 (very high). A guide from tourism and wildlife sites. */
const WHALES = {
  sapphire: [[0, 0, 0, 0, 1, 2, 2, 3, 4, 4, 3, 1], 'Tathra Headland and Eden Rotary Lookout'],
  nsw: [[0, 0, 0, 0, 2, 4, 4, 3, 3, 3, 2, 0], 'Cape Byron Lighthouse and Cape Solander'],
  seq: [[0, 0, 0, 0, 1, 3, 4, 4, 4, 3, 2, 0], 'Point Lookout on North Stradbroke Island'],
  reef: [[0, 0, 0, 0, 0, 1, 3, 4, 3, 1, 0, 0], ''],
  vic: [[0, 0, 0, 0, 1, 3, 4, 4, 3, 2, 1, 0], 'Logans Beach at Warrnambool'],
  sa: [[0, 0, 0, 0, 1, 3, 4, 4, 3, 1, 0, 0], 'Encounter Bay near Victor Harbor'],
  tas: [[0, 0, 0, 0, 2, 3, 3, 1, 3, 3, 3, 2], 'Great Oyster Bay on the east coast'],
  waSouth: [[0, 0, 0, 0, 2, 3, 3, 3, 4, 4, 3, 1], 'Cape Naturaliste, Cape Leeuwin and Albany'],
  waNorth: [[0, 0, 0, 0, 0, 2, 3, 4, 4, 3, 1, 0], ''],
  nt: [[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], '']
};
const whaleCoast = s => s.st === 'NSW' ? (s.lat < -35.9 ? 'sapphire' : 'nsw') : s.st === 'QLD' ? (s.lat < -24 ? 'seq' : 'reef') : s.st === 'WA' ? (s.lat < -31 ? 'waSouth' : 'waNorth') : { VIC: 'vic', SA: 'sa', TAS: 'tas' }[s.st] || 'nt';
function whale(spot, h, month) {
  const c = whaleCoast(spot), [year, lookouts] = WHALES[c], lvl = year[month], north = month < 7;
  let season;
  if (c === 'nt') season = 'Big whales are hardly ever seen this far north.';
  else if (!lvl) season = `Whales are down near Antarctica. They start turning up here around ${MONTHS[year.findIndex(v => v)]}.`;
  else if (c === 'sapphire') season = lvl >= 3 ? 'Humpbacks are heading south with their calves.' : lvl === 2 ? 'Humpbacks are heading north, usually further out.' : month === 11 ? 'The main season finished in November. You might get a late one.' : 'The first humpbacks are starting to pass, heading north.';
  else if (c === 'vic' || c === 'sa') season = lvl >= 3 ? 'Southern right whales come in close to have their calves.' : north ? 'The first whales of the season are turning up.' : 'It is the end of the season. You might get a late one.';
  else if (c === 'reef' || c === 'waNorth') season = lvl >= 3 ? 'Humpbacks come up to the warm water to have their calves.' : north ? 'The first humpbacks are arriving from the south.' : 'The last humpbacks are leaving for the south.';
  else season = lvl === 1 ? (north ? 'The first humpbacks are starting to pass, heading north.' : 'It is the quiet end of the season. You might get a late one.') : north ? 'Humpbacks are heading north to have their calves.' : 'Humpbacks are heading south with their calves.';
  const rough = h.sea > 2 || h.wind > 28;
  const look = rough ? 'It is rough out there at this time, so anything would be hard to spot.' : h.wind < 14 && h.sea < 1.4 ? 'The sea is calm at this time, so a blow or splash would be easy to see.' : 'The sea is a bit bumpy at this time, so look for blows rather than fins.';
  return { lvl, label: LEVEL[lvl], season, look, year, lookouts };
}
/* crocodiles and stingers up north. Areas and months are from the Queensland, WA and NT governments. */
function tropics(spot, month) {
  const { st, lat } = spot, out = [], summer = month >= 10 || month <= 4;
  if (st === 'NT' || (st === 'QLD' && lat > -23.96) || (st === 'WA' && lat > -24.9)) out.push({ kind: 'croc', title: 'Croc country', text: 'Crocodiles can be in the sea here, even with no sign up. Only get in at a marked safe swimming area.', link: { NT: 'https://becrocwise.nt.gov.au/', QLD: 'https://www.qld.gov.au/environment/plants-animals/animals/living-with/crocodiles/becrocwise', WA: 'https://exploreparks.dbca.wa.gov.au/node/209' }[st] });
  if ((st === 'NT' && (summer || month === 9)) || (summer && ((st === 'QLD' && lat > -25.9) || (st === 'WA' && lat > -22.5)))) out.push({ kind: 'sting', title: 'Stinger season', text: `Box jellyfish and Irukandji are more likely from ${st === 'NT' ? 'October' : 'November'} to May. Wear a stinger suit, and call 000 if someone is badly stung.`, link: { NT: 'https://northernterritory.com/plan/useful-information/safety-information/wildlife', QLD: 'https://www.qld.gov.au/emergency/safety/recreation/dangerous-marine', WA: 'https://www.broome.wa.gov.au/Community/Recreation/Beaches/Tropical-Marine-Jellyfish/Stinger-Safety' }[st] });
  return out;
}

/* ---------- which BOM warnings matter for a beach ---------- */
const DISTRICT = {
  NSW: s => s.lat > -29.8 ? 'Northern Rivers' : s.lat > -32.3 ? 'Mid North Coast' : s.lat > -33.15 ? 'Hunter' : s.lat > -34.15 ? 'Metropolitan' : s.lat > -35.1 ? 'Illawarra' : 'South Coast',
  VIC: s => s.lon < 143.3 ? 'South West' : s.lon < 145.6 ? 'Central' : s.lon < 147.4 ? 'South Gippsland' : 'East Gippsland',
  QLD: s => s.lat < -26.1 ? 'Southeast Coast' : s.lat < -24.4 ? 'Wide Bay' : s.lat < -22.2 ? 'Capricornia' : s.lat < -19.9 ? 'Central Coast' : s.lat < -18 ? 'Herbert' : s.lat < -15.5 ? 'North Tropical Coast' : 'Peninsula',
  SA: s => s.lon > 139.6 ? 'Lower South East' : s.lon > 138.8 ? 'Upper South East' : s.lat < -35.55 && s.lon < 138.2 && s.lon > 136.4 ? 'Kangaroo Island' : s.lon > 138 ? 'Adelaide|Mount Lofty' : s.lon > 136.6 && s.lat > -35.4 ? 'Yorke Peninsula' : s.lon > 135 ? 'Eyre Peninsula' : 'West Coast',
  WA: s => s.lat > -19.8 ? 'Kimberley' : s.lat > -22 ? 'Pilbara' : s.lat > -27 ? 'Gascoyne' : s.lat > -30.6 ? 'Central West' : s.lat > -32.8 ? 'Lower West|Perth' : s.lon < 116 ? 'South West' : s.lon < 120.5 ? 'South Coastal' : 'South East Coastal|Eucla',
  TAS: s => s.lon < 144.4 ? 'King Island' : s.lon < 146 && s.lat < -41.2 ? 'Western' : s.lat > -40.6 ? 'Furneaux' : s.lat > -41.25 ? (s.lon < 146.3 ? 'North West' : 'Central North|North East') : s.lat > -42.4 ? 'East Coast' : 'South East',
  NT: () => 'Darwin|Arnhem|Top End|Coast'
};
const inTitle = (w, spot) => (new RegExp('\\b(' + DISTRICT[spot.st](spot) + ')\\b', 'i').exec(w.title) || [])[1] || '';
const affects = (w, spot) => !!(w.surf || w.wide || inTitle(w, spot));
/* a warning in a few words: our district if it is named, otherwise the title with the state shortened */
function brief(w, spot) {
  const d = inTitle(w, spot); if (d && !w.wide) return `${w.title.split(/ (?:for|\()/)[0]} for ${d === 'Metropolitan' ? 'Sydney' : d}`;
  const t = Object.entries(STATES).reduce((s, [k, v]) => s.replace(new RegExp(v + '$'), k), w.title); return t.length > 110 ? t.slice(0, t.lastIndexOf(' ', 104)).replace(/[,\s]+$/, '') + ' and more' : t;
}

/* ---------- where the forecast comes from ---------- */
const SEA_VARS = 'wave_height,wave_period,wave_direction,swell_wave_height,swell_wave_period,swell_wave_direction,secondary_swell_wave_height,secondary_swell_wave_period,secondary_swell_wave_direction,wind_wave_height,wind_wave_period,wind_wave_direction,sea_surface_temperature,sea_level_height_msl';
const WX_VARS = 'temperature_2m,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m,uv_index';
const OTHERS = ['ecmwf_wam025', 'ncep_gfswave025', 'meteofrance_wave', 'gwam'];   // four weather services' own wave forecasts, to see if they agree
const OCEAN = s => s.sea.join() + s.tz;
const oceans = spots => [...new Map(spots.map(s => [OCEAN(s), s])).values()];   // beaches close together share a point out at sea
const sources = spots => {
  const q = (list, lat, lon) => `latitude=${list.map(lat)}&longitude=${list.map(lon)}&timezone=${list.map(s => encodeURIComponent(s.tz))}&forecast_days=8`, sea = oceans(spots);
  return [`https://marine-api.open-meteo.com/v1/marine?${q(sea, s => s.sea[0], s => s.sea[1])}&hourly=${SEA_VARS}`, `https://api.open-meteo.com/v1/forecast?${q(spots, s => s.lat, s => s.lon)}&hourly=${WX_VARS}&daily=sunrise,sunset&past_days=1`,
    `https://marine-api.open-meteo.com/v1/marine?${q(sea, s => s.sea[0], s => s.sea[1])}&hourly=wave_height&models=${OTHERS}`];
};
/* the same list in our own web address, for the shared copy */
const MAX_SPOTS = 12;
const spotQuery = spots => spots.map(s => [s.lat, s.lon, ...s.sea].join()).join('_');
function readQuery(q) {
  const rows = String(q || '').split('_'); if (rows.length > MAX_SPOTS) return null;
  const out = rows.map(r => /^(-?\d{1,3}(\.\d{1,3})?,?){4}$/.test(r) ? r.split(',').map(Number) : []);
  return out.every(v => v.length === 4 && inOz(v[0], v[1]) && inOz(v[2], v[3])) ? out.map(([lat, lon, a, b]) => dress({ lat, lon, sea: [a, b] })) : null;
}
async function getJSON(url, { f = fetch, ms = 12000, tries = 1 } = {}) {
  for (let n = 1; ; n++) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
    try { const r = await f(url, { signal: c.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
    catch (e) { if (n >= tries) throw e; await new Promise(ok => setTimeout(ok, 1200 * n)); }
    finally { clearTimeout(t); }
  }
}
async function openMeteo(spots, opts) {
  const list = j => Array.isArray(j) ? j : [j], [a, b, c] = sources(spots), extra = getJSON(c, opts).then(list).catch(() => null);
  const [sea, wx] = (await Promise.all([a, b].map(u => getJSON(u, opts)))).map(list), alt = await extra;
  return { at: Date.now(), sea, wx, ...(alt && alt.length === sea.length ? { alt: alt.map(q => ({ hourly: Object.fromEntries(Object.entries(q.hourly || {}).filter(([k]) => k === 'time' || k.startsWith('wave_height'))) })) } : {}) };
}
const goodData = (d, spots = d && d.spots) => !!d && Array.isArray(spots) && spots.length > 0 && Array.isArray(d.sea) && Array.isArray(d.wx) && d.sea.length === oceans(spots).length && d.wx.length === spots.length && d.sea.every(s => s.hourly) && d.wx.every(w => w.hourly && w.daily);
/* how much the weather services agree about a stretch of hours: the lowest and highest wave height out at sea, and how sure that makes it */
function agree(data, spot, date, hs) {
  const q = data.alt && data.alt[oceans(data.spots).map(OCEAN).indexOf(OCEAN(spot))]; if (!q || !hs.length) return null;
  const at = hs.map(h => q.hourly.time.indexOf(`${date}T${String(h.hour).padStart(2, '0')}:00`)).filter(i => i >= 0), v = [];
  for (const k in q.hourly) if (k !== 'time') { const l = at.map(i => q.hourly[k][i]).filter(num); if (l.length && l.length === at.length) v.push(l.reduce((s, x) => s + x, 0) / l.length); }
  if (v.length < 2) return null;
  const lo = Math.min(...v), hi = Math.max(...v), gap = (hi - lo) / Math.max(.6, (hi + lo) / 2);
  return { lo, hi, n: v.length, sure: gap < .22 || hi - lo < .15 ? 2 : gap < .45 ? 1 : 0 };
}
/* every beach, every day from today, with its best and worst times. Each beach runs on its own clock. */
function buildAll(data, rider, tune = {}, clockIn = nowIn, { tide = {}, warned } = {}) {
  const pts = oceans(data.spots).map(OCEAN);
  return data.spots.map((s, i) => {
    const now = clockIn(s.tz), days = buildSpot(s, data.sea[pts.indexOf(OCEAN(s))], data.wx[i], rider, tune[s.id] || 1, { tide: tide[s.id], warned }).filter(d => d.date >= now.date);
    for (const d of days) d.win = windows(d, d.date === now.date ? now.hour : 0);
    return { spot: s, days };
  });
}
export { agree, TIDES, inOz, breaking, WAVES, shortSpan, suit, uvWord, gapWord, windWord, shortWhy, KNOWN, STATES, known, near, apart, dress, cleanSpot, pickedId, readId, label, MONTHS, SIZE, clamp, num, word, sizeWord, compass, metres, clock, clockMin, span, esc, wetsuit, tier, nowIn, dayOf, why, shark, sharkInfo, whale, tropics, affects, brief, getJSON, openMeteo, goodData, spotQuery, readQuery, buildAll };
