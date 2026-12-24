// Works out a beach from a map: where the sand is, which way it faces, what shelters it, and where the open sea is.
// coast.bin is Australia's coastline from GSHHG (LGPL), thinned to about 40 m in the south and 300 m in the far north.
const rad = d => d * Math.PI / 180, deg = r => (r * 180 / Math.PI + 360) % 360;
const turn = (a, b) => ((a - b + 540) % 360) - 180;   // signed difference between two directions
const curve = (p, x) => { for (let i = 1; i < p.length; i++) if (x <= p[i][0]) { const [a, b] = p[i - 1], [c, d] = p[i]; return b + (d - b) * Math.max(0, x - a) / (c - a); } return p[p.length - 1][1]; };
// how much of a swell gets in when it arrives this many degrees off straight-on
const BEND = [[0, .88], [35, .88], [55, .80], [70, .68], [90, .50], [105, .31], [125, .17], [155, .06], [180, .05]];
export function readCoast(buf) {
  const b = new Uint8Array(buf), rings = []; let i = 0;
  const n = () => { let v = 0, m = 1, c; do { c = b[i++]; v += (c & 127) * m; m *= 128; } while (c > 127); return v; }, z = () => { const v = n(); return v % 2 ? -(v + 1) / 2 : v / 2; };
  for (let c; (c = z()) > 0;) { const r = new Float64Array(c * 2); let x = 0, y = 0; for (let k = 0; k < c; k++) { x += z(); y += z(); r[2 * k] = x / 1e4; r[2 * k + 1] = y / 1e4; } rings.push(r); }
  return rings;
}
/* the coast around a point, in kilometres east and north of it */
function around(rings, lat, lon, R) {
  const kx = 111.32 * Math.cos(rad(lat)), ky = 110.9, near = [], seg = [];
  for (const r of rings) {
    const n = r.length / 2; let hit = false;
    const X = k => (r[2 * k] - lon) * kx, Y = k => (r[2 * k + 1] - lat) * ky;
    for (let k = 0; k < n; k++) { const j = (k + 1) % n, x = X(k), y = Y(k), u = X(j), v = Y(j); if (Math.min(x, u) > R || Math.max(x, u) < -R || Math.min(y, v) > R || Math.max(y, v) < -R) continue; seg.push([x, y, u, v]); hit = true; near.push([r, k]); }
  }
  return { kx, ky, seg, near };
}
const clear = (seg, px, py) => { let m = 1e9; for (const [x, y, u, v] of seg) { const a = u - x, b = v - y, l = a * a + b * b, t = l ? Math.min(1, Math.max(0, ((px - x) * a + (py - y) * b) / l)) : 0, d = (px - x - a * t) ** 2 + (py - y - b * t) ** 2; if (d < m) m = d; } return Math.sqrt(m); };
function fetchTo(seg, px, py, dir, max) { const dx = Math.sin(rad(dir)), dy = Math.cos(rad(dir)); let m = max; for (const [x, y, u, v] of seg) { const a = u - x, b = v - y, q = dx * b - dy * a; if (Math.abs(q) < 1e-12) continue; const t = ((x - px) * b - (y - py) * a) / q, w = ((x - px) * dy - (y - py) * dx) / q; if (t > .01 && t < m && w >= 0 && w <= 1) m = t; } return m; }
/* which way the shore faces, from the line of the coast 700 m either side. Rings run with the sea on their right. */
function facing(r, k, f, g) {
  const n = r.length / 2, P = i => [(r[2 * (((i % n) + n) % n)] - g.lon) * g.kx, (r[2 * (((i % n) + n) % n) + 1] - g.lat) * g.ky], A = P(k), B = P(k + 1), at = [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f];
  const walk = s => { let p = at, i = s > 0 ? k + 1 : k, left = .7; for (let c = 0; c < 200; c++) { const q = P(i), d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d >= left) return [p[0] + (q[0] - p[0]) * left / d, p[1] + (q[1] - p[1]) * left / d]; left -= d; p = q; i += s; } return p; };
  const a = walk(-1), b = walk(1), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  // out: how far this bit sticks out to sea past the line joining its ends. Points stick out, beaches curve in.
  return { at, face: deg(Math.atan2(b[1] - a[1], -(b[0] - a[0]))), out: ((at[1] - a[1]) * -(b[0] - a[0]) + (at[0] - a[0]) * (b[1] - a[1])) / l };
}
const REACH = 36;   // km of open water that counts as open sea
export function shelter(rays, face) {   // rays: 48 distances to land, one every 7.5 degrees
  const see = dir => { let s = 0, w = 0; for (let i = 0; i < 48; i++) { const q = Math.exp(-((turn(i * 7.5, dir) / 36) ** 2)); s += q * Math.min(1, Math.max(0, (rays[i] - 1) / (REACH - 3))); w += q; } return s / w; };
  return Array.from({ length: 8 }, (_, i) => { const t = turn(i * 45, face), e = face + Math.max(-40, Math.min(40, t)); return Math.round(curve(BEND, Math.abs(t)) * (.30 + .70 * see(e)) * 100) / 100; });
}
/* a point in the water just off the sand. A spot that is really on land hits the coastline straight away, so the one that can see furthest wins. */
function oceanSide(g, at, face, km) {
  let best = null;
  for (const d of [km, .5, .9, 1.4, 2, 2.8]) for (const a of [0, -30, 30]) {
    const s = rad(face + a), x = at[0] + Math.sin(s) * d, y = at[1] + Math.cos(s) * d; let v = 0;
    for (let b = -45; b <= 45; b += 15) v += fetchTo(g.seg, x, y, face + b, REACH);
    v /= 7 * REACH; if (v > .85) return [x, y]; v -= d * .05; if (!best || v > best.v) best = { v, x, y };
  }
  return [best.x, best.y];
}
function finish(g, at, face, km) {   // shelter and an offshore point for one spot on the sand
  const [px, py] = oceanSide(g, at, face, km), rays = Array.from({ length: 48 }, (_, i) => fetchTo(g.seg, px, py, i * 7.5, REACH)); let sea = null;
  for (const d of [12, 15, 9, 6, 18, 4]) for (let a = -75; a <= 75; a += 15) { if (fetchTo(g.seg, px, py, face + a, REACH) < d + 1) continue; const s = rad(face + a), x = px + Math.sin(s) * d, y = py + Math.cos(s) * d, v = Math.min(7, clear(g.seg, x, y)) - Math.abs(a) / 40; if (!sea || v > sea.v + .4) sea = { v, x, y }; }
  const ll = (x, y) => [Math.round((g.lat + y / g.ky) * 1e3) / 1e3, Math.round((g.lon + x / g.kx) * 1e3) / 1e3], p = ll(at[0], at[1]);
  return { lat: p[0], lon: p[1], face: Math.round(face) % 360, open: shelter(rays, face), sea: sea ? ll(sea.x, sea.y) : ll(px, py), wide: Math.max(...rays) };
}
const setup = (rings, lat, lon, R) => ({ lat, lon, ...around(rings, lat, lon, R) });
/* a beach whose direction is already known: go to the closest bit of coast and work out its shelter */
export function placeFacing(rings, lat, lon, face, within = 2) {
  const g = setup(rings, lat, lon, REACH + 24); let m = null;
  for (const [x, y, u, v] of g.seg) { const a = u - x, b = v - y, l = a * a + b * b, t = l ? Math.min(1, Math.max(0, -(x * a + y * b) / l)) : 0, q = [x + a * t, y + b * t], d = Math.hypot(...q); if (!m || d < m.d) m = { d, q }; }
  return m && m.d <= within ? { ...finish(g, m.q, face, .9), away: Math.round(m.d * 100) / 100 } : null;
}
/* the best bit of ocean coast for a town, suburb or beach name */
export function placeBeach(rings, lat, lon, within = 12) {
  const g = setup(rings, lat, lon, within + REACH + 12); let best = null; const cand = [];
  for (const [r, k] of g.near) {
    const n = r.length / 2, j = (k + 1) % n, x = (r[2 * k] - lon) * g.kx, y = (r[2 * k + 1] - lat) * g.ky, u = (r[2 * j] - lon) * g.kx, v = (r[2 * j + 1] - lat) * g.ky, l = Math.hypot(u - x, v - y);
    // the closest point of each piece of coast, plus one every 300 m
    const t0 = l ? Math.min(1, Math.max(0, -(x * (u - x) + y * (v - y)) / (l * l))) : 0, ts = [t0]; for (let s = .15; s < l; s += .3) ts.push(s / l);
    for (const t of ts) { const d = Math.hypot(x + (u - x) * t, y + (v - y) * t); if (d <= within) cand.push([d, r, k, t]); }
  }
  cand.sort((a, b) => a[0] - b[0]);
  for (const [d, r, k, t] of cand) {
    if (best && d >= best.score) break;
    const f = facing(r, k, t, g), s = rad(f.face), px = f.at[0] + Math.sin(s) * .12, py = f.at[1] + Math.cos(s) * .12; let o = 0;
    for (let a = -75; a <= 75; a += 15) o += fetchTo(g.seg, px, py, f.face + a, REACH) >= REACH ? 1 : 0;
    o /= 11; const score = d + 7 * (1 - Math.min(1, o / .55)) ** 1.3 + 14 * Math.max(0, f.out + .02); if (!best || score < best.score) best = { score, d, o, ...f };
  }
  return best && best.o >= .1 ? { ...finish(g, best.at, best.face, .12), away: Math.round(best.d * 10) / 10, exposed: Math.round(best.o * 100) / 100 } : null;
}
/* quick check, so inland towns never show up in a search */
export function nearCoast(rings, lat, lon, km = 12) { const a = km / 110.9, b = km / (111.32 * Math.cos(rad(lat))); for (const r of rings) for (let i = 0; i < r.length; i += 2) if (Math.abs(r[i + 1] - lat) < a && Math.abs(r[i] - lon) < b) return true; return false; }
let coast = null;
export async function loadCoast(url = 'coast.bin') { if (!coast) { const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status); coast = readCoast(await r.arrayBuffer()); } return coast; }
