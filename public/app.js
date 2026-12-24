import { breaking, known, near, cleanSpot, readId, label, MONTHS, SIZE, clamp, num, word, sizeWord, compass, metres, clock, clockMin, span, shortSpan, shortWhy, esc, suit, uvWord, gapWord, windWord, tier, nowIn, dayOf, why, shark, sharkInfo, whale, tropics, affects, brief, getJSON, openMeteo, goodData, spotQuery, buildAll } from './model.js';
import { findBeach, fromLink, setupFind } from './find.js';
import { installed, offerGuide, openGuide, setupInstall } from './install.js';
import { createScene, skyTop } from './scene3d.js';
import { cleanName, greet } from './greet.js';

/* ---------- load and save ---------- */
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('turasurf.' + k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem('turasurf.' + k, JSON.stringify(v)); } catch (e) { } }
};
async function fetchAll(spots) {
  try { const d = { ...await getJSON('/api/forecast?b=' + spotQuery(spots), { ms: 9000 }), spots }; if (goodData(d)) return d; } catch (e) { }   // the shared copy
  const d = { ...await openMeteo(spots, { tries: 3 }), spots };                                                                               // or straight from the source
  if (!goodData(d)) throw new Error('Forecast came back incomplete');
  return d;
}

/* ---------- state ---------- */
const $ = id => document.getElementById(id);
const link = new URLSearchParams(location.search);
const state = { data: null, warnings: [], tune: store.get('tune') || {}, alerts: store.get('alerts'), beach: null, guest: null, rider: store.get('rider') || 'beginner', date: link.get('date'), hour: null, built: null, saved: false, busy: false };
if (!SIZE[state.rider]) state.rider = 'beginner';

/* ---------- beaches: the ones picked on this phone, plus the well-known ones near the current one ---------- */
let mine = (Array.isArray(store.get('mine')) ? store.get('mine') : []).map(cleanSpot).filter(Boolean);
const saveMine = () => store.set('mine', mine.map(s => s.picked ? s : { id: s.id }));
const lookup = id => known(id) || mine.find(s => s.id === id) || (state.guest && state.guest.id === id ? state.guest : null);
const spotNow = () => lookup(state.beach);
function remember(spot) {
  const keep = new Set([...crew.list.map(p => p.beach), state.alerts && state.alerts.beach]), rest = mine.filter(s => s.id !== spot.id);
  mine = [spot, ...rest.filter((s, i) => i < 11 || keep.has(s.id))]; saveMine();
}
function group(spot) { const g = [spot]; for (const s of [...mine.slice(0, 4), ...near(spot, 80, 8)]) if (g.length < 9 && !g.some(q => q.id === s.id)) g.push(s); return g; }
const inData = id => !!state.data && state.data.spots.some(s => s.id === id);
/* go to a beach. fresh: it came from the search, so its neighbours should come along too */
function choose(spot, { date, fresh } = {}) {
  remember(spot); state.beach = spot.id; state.guest = null; keepChoices(); if (date) state.date = date; state.hour = null;
  const have = inData(spot.id); if (have) render();
  if (!have || (fresh && group(spot).some(s => !inData(s.id)))) load(true, group(spot));
}

function build() {
  const now = nowIn(spotNow().tz);
  state.now = now;
  state.built = buildAll(state.data, state.rider, state.tune);
  const days = cur().days;
  if (!days.length) return false;
  if (!days.some(d => d.date === state.date)) { state.date = (days[0].win ? days[0] : days[1] || days[0]).date; state.hour = null; }
  return true;
}
const cur = () => state.built.find(b => b.spot.id === state.beach);
const today = () => cur().days.find(d => d.date === state.date) || cur().days[0];
function defaultHour(d) {
  const n = state.now;
  if (d.date === n.date && d.light.some(h => h.hour === n.hour)) return n.hour;
  if (d.win && d.win.out) { const bad = d.win.best.hs.find(h => h.danger) || d.light.find(h => h.danger); if (bad) return bad.hour; }   // a day to stay out opens on why
  if (d.win) return d.win.best.hs[Math.floor((d.win.best.hs.length - 1) / 2)].hour;
  return d.light[d.light.length - 1].hour;
}
const dayLabel = date => {
  const n = state.now.date; if (date === n) return 'Today';
  const t = new Date(Date.parse(n + 'T00:00Z') + 864e5).toISOString().slice(0, 10);
  return date === t ? 'Tomorrow' : dayOf(date).name;
};

/* ---------- the picture ---------- */
/* the 3D scene, or a flat drawing on phones that can't do 3D */
let sea3d = null; const still = matchMedia('(prefers-reduced-motion: reduce)');
try { sea3d = createScene($('gl')); if (sea3d) fetch('surfer.bin').then(r => r.ok && r.arrayBuffer()).then(b => b && sea3d.model(b)).catch(() => { }); } catch (e) { console.warn(e); }
if (!sea3d) $('gl').hidden = true; else $('gl').addEventListener('webglcontextlost', () => { sea3d.stop(); sea3d = null; $('gl').hidden = true; if (state.built) renderHour(); });
let heroSeen = true; if ('IntersectionObserver' in window) new IntersectionObserver(e => { heroSeen = e[0].isIntersecting; roll(); }).observe($('hero'));
function roll() { if (sea3d) heroSeen && !document.hidden && !still.matches && state.built ? sea3d.start() : sea3d.stop(); }
const SKY = { low: ['#0C1428', '#FFA06E'], rain: ['#08181E', '#7F9A9F'], cloud: ['#07202A', '#BBD8D6'], clear: ['#05202B', '#9BE8E2'] };
const mood = (h, day) => h.rain >= .2 || h.code >= 95 ? 'rain' : h.hour < day.rise + 1 || h.hour + 1 > day.set - .5 ? 'low' : h.code >= 3 ? 'cloud' : 'clear';
function scene(h, day) {
  /* drawn to scale: s is pixels per metre, the person is 1.7 m */
  const W = 400, base = 262, F = Math.max(.12, h.face), s = Math.min(66, 142 / Math.max(F, 1.7)), H = F * s, p = 1.7 * s;
  const m = mood(h, day), [top, low] = SKY[m], f = clamp((h.hour - day.rise) / (day.set - day.rise), 0, 1);
  const x0 = clamp(330 - 1.4 * H, 120, 205), X = u => (x0 + u * H).toFixed(1), Y = v => (base - v * H).toFixed(1), tail = Math.min(W, x0 + 3.3 * H).toFixed(1);
  const sea = m === 'rain' ? ['#6FA3AC', '#4D8893'] : ['#5CC5C9', '#2FA3B0'];
  const wave = `M-5 ${base + 4}L-5 ${base}L${X(0)} ${base}C${X(.62)} ${Y(-.02)} ${X(1.12)} ${Y(.26)} ${X(1.05)} ${Y(.68)}C${X(1.01)} ${Y(.85)} ${X(.84)} ${Y(.9)} ${X(.66)} ${Y(.7)}C${X(.74)} ${Y(.97)} ${X(1.02)} ${Y(1.03)} ${X(1.3)} ${Y(1)}C${X(1.9)} ${Y(.92)} ${X(2.4)} ${Y(.32)} ${tail} ${Y(.3)}L${W + 5} ${Y(.3)}L${W + 5} 310L-5 310Z`;
  const shine = `M${X(.05)} ${base}C${X(.62)} ${Y(-.02)} ${X(1.12)} ${Y(.26)} ${X(1.05)} ${Y(.68)}C${X(1.36)} ${Y(.22)} ${X(.92)} ${Y(-.12)} ${X(.05)} ${base}Z`;
  const lip = `M${X(1.05)} ${Y(.68)}C${X(1.01)} ${Y(.85)} ${X(.84)} ${Y(.9)} ${X(.66)} ${Y(.7)}C${X(.74)} ${Y(.97)} ${X(1.02)} ${Y(1.03)} ${X(1.3)} ${Y(1)}C${X(1.12)} ${Y(.98)} ${X(1.08)} ${Y(.86)} ${X(1.05)} ${Y(.68)}Z`;
  const bits = [];
  if (h.kind === 'offshore' && h.wind > 9) for (let i = 0; i < 3; i++) bits.push(`<path d="M${X(1.02 + i * .13)} ${Y(1.03 + i * .02)}q${(.3 * H + 8).toFixed(1)} ${-9 - i * 5} ${(.5 * H + 16 + i * 6).toFixed(1)} ${-5 - i * 3}"/>`);
  for (let i = 0, n = Math.round((1 - h.windScore) * 7); i < n; i++) { const cx = x0 + H * 1.6 + ((i * 67) % Math.max(50, W - x0 - H * 1.6 - 24)), cy = base - H * .1 + (i * 13) % 30; bits.push(`<path d="M${cx.toFixed(1)} ${cy.toFixed(1)}q5 -6 10 0t10 0"/>`); }
  const cloud = (x, y, k) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0 0a11 11 0 0 1 3-21a17 17 0 0 1 32-5a13 13 0 0 1 20 9a9 9 0 0 1 1 17z"/>`;
  return `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Drawing to scale: a ${metres(h.face)} wave next to a 1.7 metre person">
    <defs><linearGradient id="g1" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${low}"/></linearGradient><linearGradient id="g2" x2="0" y2="1"><stop stop-color="${sea[0]}"/><stop offset="1" stop-color="${sea[1]}"/></linearGradient><linearGradient id="g3" x2="0" y2="1"><stop stop-color="#0E8391"/><stop offset="1" stop-color="#0A5566"/></linearGradient></defs>
    <rect y="-100" width="400" height="256" fill="${top}"/><rect width="400" height="158" fill="url(#g1)"/>
    ${m === 'clear' || m === 'low' ? `<circle cx="${(180 + f * 90).toFixed(0)}" cy="${(146 - Math.sin(f * Math.PI) * 8).toFixed(0)}" r="17" fill="${m === 'low' ? '#FF8A5B' : '#FFCB47'}"/>` : ''}
    ${m === 'cloud' || m === 'rain' ? `<g fill="#fff" fill-opacity="${m === 'rain' ? .5 : .8}">${cloud(196, 146, .8)}${cloud(20, 152, .55)}</g>` : ''}
    ${m === 'rain' ? `<g stroke="#5F868F" stroke-width="2" stroke-linecap="round">${Array.from({ length: 15 }, (_, i) => `<path d="M${i * 27 + 8} ${128 + (i * 17) % 24}l-3 9"/>`).join('')}</g>` : ''}
    <path d="M400 158V134C372 130 352 136 336 143C316 151 304 154 290 158Z" fill="#D9704E"/><path d="M400 137V130C372 125 352 131 338 138C352 137 380 135 400 143Z" fill="#2E7D67"/>
    <rect y="157" width="400" height="150" fill="url(#g2)"/>
    <g class="lines" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-linecap="round"><path d="M20 176h34M150 171h22M262 178h40M352 170h26"/><path d="M96 194h26M205 190h36M318 198h30" style="animation-delay:-3s"/></g>
    <path d="M0 ${base - 14}C60 ${base - 20} 110 ${base - 8} ${x0 + 10} ${base + 2}L-5 ${base + 50}Z" fill="#F9DDB8"/>
    <g class="roll" style="transform-origin:${x0.toFixed(0)}px ${base}px;animation-duration:${clamp(h.period * .8, 4, 11).toFixed(1)}s"><path d="${wave}" fill="url(#g3)"/><path d="${shine}" fill="#46C3C4"/><path d="${lip}" fill="#fff"/><g fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round">${bits.join('')}</g></g>
    <path d="M-5 276C50 268 110 ${base + 10} ${x0} ${base + 8}L${x0 + 60} 310L-5 310Z" fill="#F9DDB8"/>
    <g transform="translate(60 ${base + 6}) scale(${(p / 100).toFixed(3)})" fill="#06343F"><rect x="11" y="-70" width="15" height="50" rx="7.500" fill="#FF8A5B" transform="rotate(5 18 -45)"/><circle cy="-92" r="7.8"/><path d="M-10 -78Q0 -85 10 -78L16 -56Q17 -50 12 -49L8 -64L8 -44L9 -2Q9 0 6 0L2 0L0 -38L-2 0L-6 0Q-9 0 -9 -2L-8 -44L-8 -64L-12 -48Q-17 -48 -16 -54Z"/></g>
  </svg>`;
}
const arrow = (h, n = 20) => `<svg width="${n}" height="${n}" viewBox="-10 -10 20 20" aria-hidden="true"><path transform="rotate(${Math.round((h.from + 180) % 360)})" d="M0 -9L6.500 7.500L0 3.500L-6.500 7.500Z" fill="${h.kind === 'onshore' ? '#FF6B81' : h.kind === 'offshore' ? '#45E6D8' : '#A9CBCF'}"/></svg>`;

const ICON = {
  wind: ['#5CE9DC', '#0E8E9A'], gust: ['#B9A2FF', '#5B43C9', '<path d="M3 8h11a3 3 0 1 0-3-3M3 12.500h15.500a3 3 0 1 1-3 3M3 17h7a2.600 2.600 0 1 1-2.600 2.600"/>'],
  water: ['#6FC3FF', '#1B63C9', '<path fill="#fff" stroke="none" d="M12 2.500C15.500 7 19 10.800 19 14.700A7 7 0 0 1 5 14.700C5 10.800 8.500 7 12 2.500Z"/><path stroke="#1B63C9" stroke-width="2" d="M8.600 15a3.500 3.500 0 0 0 3 3.300"/>'],
  sun: ['#FFD66B', '#F07A2A', '<circle cx="12" cy="12" r="4.600" fill="#fff"/><path d="M12 1.800v2M12 20.200v2M1.800 12h2M20.200 12h2M4.800 4.800l1.400 1.400M17.800 17.800l1.400 1.400M4.800 19.200l1.400-1.400M17.800 6.200l1.400-1.400"/>'],
  cloud: ['#B7D3DC', '#54808E', '<path fill="#fff" stroke="none" d="M7 19a5 5 0 0 1-.5-10A6.500 6.500 0 0 1 19 10.200 4.500 4.500 0 0 1 18 19Z"/>'],
  rain: ['#8FB9CF', '#33617A', '<path fill="#fff" stroke="none" d="M7 15a4.500 4.500 0 0 1-.4-9A6 6 0 0 1 18 7.200 4 4 0 0 1 17 15Z"/><path d="M8 18l-1 3M12.500 18l-1 3M17 18l-1 3"/>'],
  tide: ['#4FE3B4', '#0B7F74'], gap: ['#FF9FB6', '#C93B6B', '<path d="M2 9c3-5 5-5 7 0M15 9c2-5 4-5 7 0M4.500 17h15M7.500 14l-3 3 3 3M16.500 14l3 3-3 3"/>'],
  sea: ['#58A7F5', '#173F9E', '<path d="M2 8c2.500-3 4.500-3 6.700 0s4.300 3 6.600 0 4.200-3 6.700 0M2 14c2.500-3 4.500-3 6.700 0s4.300 3 6.600 0 4.200-3 6.700 0M2 20c2.500-3 4.500-3 6.700 0s4.300 3 6.600 0 4.200-3 6.700 0"/>'],
  uv: ['#FFB36B', '#D9432F', '<path d="M3 18h18M6.500 18a5.500 5.500 0 0 1 11 0M12 5v3.500M4.200 9.200l2.300 2.300M19.800 9.200l-2.300 2.300"/>']
};
/* the day as bars: taller and brighter is better. Shaded bands show the best and worst windows, and a line shows now */
function dayBars() {
  const day = today(), L = day.light, W = Math.max(260, Math.round($('line').clientWidth || 340)), n = L.length, cw = W / n, w = day.win, isT = day.date === state.now.date, nowH = isT ? state.now.hour : -1;
  const top = w ? 31 : 10, bh = 52, base = top + bh, out = [], i = L.findIndex(h => h.hour === state.hour), at = h => L.findIndex(q => q.hour === h), bands = [];
  if (w && w.out) {   // no safe two hours: show when it is unsafe
    let run = null, best = null; L.forEach((h, k) => { if (h.danger && h.hour >= nowH) { if (!run) run = { a: k, n: 0 }; run.n++; if (!best || run.n > best.n) best = run; bands[bands.length - 1] === run || bands.push(run); } else run = null; });
    for (const b of bands) { b.c = 'worst'; if (b === best) b.text = `Not safe ${shortSpan({ from: L[b.a].hour, to: L[b.a].hour + b.n })}`; }
  } else if (w && !w.flat) for (const [q, c, t] of [[w.best, 'best', 'Best'], [w.worst, 'worst', 'Worst']]) bands.push({ a: at(q.from), n: q.hs.length, c, text: `${t} ${shortSpan(q)}` });
  for (const b of bands) { b.x1 = b.a * cw + 1; b.x2 = (b.a + b.n) * cw - 1; out.push(`<rect class="band ${b.c}" x="${b.x1.toFixed(1)}" y="${top - 7}" width="${(b.x2 - b.x1).toFixed(1)}" height="${bh + 12}" rx="8"/>`); }
  if (i >= 0) out.push(`<rect class="pick-col" x="${(i * cw).toFixed(1)}" y="${top - 6}" width="${cw.toFixed(1)}" height="${bh + 10}" rx="7"/>`);
  L.forEach((h, k) => { const t = Math.max(6, h.rating / 10 * bh), bw = Math.min(24, cw - 5); out.push(`<rect class="c${tier(h.rating)}${h.hour < nowH ? ' gone' : ''}" x="${(k * cw + (cw - bw) / 2).toFixed(1)}" y="${(base - t).toFixed(1)}" width="${bw.toFixed(1)}" height="${t.toFixed(1)}" rx="5"/><rect fill="url(#gl1)" x="${(k * cw + (cw - bw) / 2).toFixed(1)}" y="${(base - t).toFixed(1)}" width="${bw.toFixed(1)}" height="${t.toFixed(1)}" rx="5"/>`); });
  const tags = bands.filter(b => b.text).map(b => ({ c: b.c, label: b.text, half: b.text.length * 3.9 + 2, x: (b.x1 + b.x2) / 2 })).sort((p, q) => p.x - q.x);
  for (const t of tags) t.x = clamp(t.x, t.half, W - t.half);
  if (tags.length === 2) { const [p, q] = tags, over = p.x + p.half + 8 - (q.x - q.half); if (over > 0) { p.x = Math.max(p.half, p.x - over / 2); q.x = Math.min(W - q.half, Math.max(q.x, p.x + p.half + q.half + 8)); p.x = Math.min(p.x, q.x - q.half - p.half - 8); } }
  if (w && w.flat && !w.out) tags.push({ c: '', label: 'Much the same all day', x: W / 2 });
  for (const t of tags) out.push(`<text class="tag ${t.c}" x="${t.x.toFixed(1)}" y="15">${t.label}</text>`);
  const ni = at(nowH), nx = ni < 0 ? -99 : (ni + state.now.min / 60) * cw, px = clamp(nx, 23, W - 23);
  if (ni >= 0) out.push(`<path class="nowline" d="M${nx.toFixed(1)} ${top - 9}V${base + 9}"/><circle class="nowdot" cx="${nx.toFixed(1)}" cy="${top - 9}" r="4"/><rect class="nowpill" x="${(px - 22).toFixed(1)}" y="${base + 8}" width="44" height="21" rx="10.500"/><text class="nowtext" x="${px.toFixed(1)}" y="${base + 23}">Now</text>`);
  L.forEach((h, k) => { const x = (k + .5) * cw; if (h.hour % 3 === 0 && (ni < 0 || Math.abs(x - px) > 45)) out.push(`<text class="ax" x="${x.toFixed(1)}" y="${base + 23}">${clock(h.hour).replace(' ', '')}</text>`); });
  $('line').innerHTML = `<svg width="${W}" height="${base + 31}" viewBox="0 0 ${W} ${base + 31}" aria-hidden="true"><defs><linearGradient id="gl1" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".5"/><stop offset=".45" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient></defs>${out.join('')}</svg>`;
  const h = L[i], el = $('line'); if (!h) return;
  el.setAttribute('aria-valuemin', L[0].hour); el.setAttribute('aria-valuemax', L[n - 1].hour); el.setAttribute('aria-valuenow', h.hour);
  el.setAttribute('aria-valuetext', `${clock(h.hour)}, rating ${h.rating.toFixed(1)} out of 10, waves ${metres(h.face)}${isT && h.hour === nowH ? ', now' : ''}${w && !w.flat && !w.out ? w.best.hs.includes(h) ? ', in the best window' : w.worst.hs.includes(h) ? ', in the worst window' : '' : ''}`);
}
/* a little side view of the beach: sand on the left, and a wave breaking where and how it should */
function wavePic(b, face) {
  const W = 340, y = 34, s = b.kind === 'flat' ? 3 : clamp(7 + face * 8, 9, 25), x = ['shore', 'lap', 'surge', 'flat'].includes(b.kind) ? 38 + s : 58 + b.pos * (W - 116), n = v => v.toFixed(1), P = (...a) => a.map(([u, v]) => n(x + u * s) + ' ' + n(y - v * s)).join(' ');
  const curl = `M${P([1.9, 0])}C${P([1.1, .1], [.8, .95], [.15, 1])}C${P([-.4, 1.03], [-.72, .74], [-.62, .3])}C${P([-.46, .6], [-.22, .72], [.02, .6])}C${P([.32, .46], [.16, .08], [-.3, 0])}Z`, hump = `M${P([-1.5, 0])}C${P([-.7, 0], [-.45, 1], [.05, 1])}C${P([.6, 1], [.9, 0], [2, 0])}Z`;
  const foam = (u, v, q) => `<circle cx="${n(x + u * s)}" cy="${n(y - v * s)}" r="${n(q * s)}"/>`, hard = ['dump', 'barrel', 'shore', 'big'].includes(b.kind), shoreX = 34;
  let wave = `<path class="wv" d="${hard ? curl : hump}"/>`;
  if (b.kind === 'crumble' || b.kind === 'roll' || b.kind === 'lap') wave += `<g class="fm">${foam(-.1, .98, .2)}${foam(-.38, .8, .22)}${foam(-.62, .52, .22)}${b.kind === 'crumble' ? foam(-.84, .24, .22) : ''}</g>`;
  if (hard) wave += `<g class="fm">${foam(-.62, .3, .13)}${foam(-.74, .06, .2)}${foam(-1.02, .04, .15)}${b.kind === 'dump' || b.kind === 'big' ? foam(-.5, .02, .22) + foam(-1.28, .03, .13) : ''}</g>`;
  if (b.kind === 'chop' || b.kind === 'storm') wave = [.02, .24, .47, .68, .88].map((k, m) => { const u = 60 + k * (W - 90), q = (5 + (m * 7) % 5) * (b.kind === 'storm' ? 1.9 : 1); return `<path class="wv" d="M${n(u - q * 1.7)} ${y}Q${n(u - 2)} ${y - q * 2.1} ${n(u + q * 1.7)} ${y}Z"/><g class="fm"><circle cx="${n(u - 2)}" cy="${n(y - q * .95)}" r="2.4"/><circle cx="${n(u - 6)}" cy="${n(y - q * .6)}" r="1.9"/></g>`; }).join('');
  const trail = !['flat', 'chop', 'storm', 'surge'].includes(b.kind) && x - 1.4 * s > shoreX + 16 ? `<path class="wash" d="M${shoreX + 8} ${y + 1}H${n(x - 1.4 * s)}"/>` : '';
  return `<svg viewBox="0 0 ${W} 58" aria-hidden="true"><path class="sea" d="M${shoreX} ${y}H${W}V58H20Z"/><path class="sand" d="M0 22Q20 25 ${shoreX} ${y}L72 48Q90 53 ${W} 54V58H0Z"/>${trail}${wave}</svg>`;
}
function waveCard(h, at) {
  const b = breaking(h);
  $('wave').innerHTML = `<p class="wtop"><b>${b.name}</b><span>${at === 'now' ? 'Now' : clock(h.hour)}</span></p>${wavePic(b, h.face)}<p class="ends" aria-hidden="true"><span>Shore</span><span>Out the back</span></p><p>${b.does}${['chop', 'storm', 'flat', 'big', 'shore'].includes(b.kind) ? '' : ` Breaking ${b.where}.`}${b.care ? ` <strong>${b.care}</strong>` : ''}</p><p class="aka">Also called ${b.aka.replace(/, ([^,]*)$/, ' or $1')}</p>`;
}
function tideChart() {
  const day = today(), A = day.all.filter(h => num(h.tide)); if (A.length < 20) { $('tide').innerHTML = '<p class="soft">No tide numbers for this day.</p>'; return; }
  const W = Math.max(260, Math.round($('tide').clientWidth ? $('tide').clientWidth - 24 : Math.min(innerWidth, 640) - 56)), top = 44, bh = 52, v = A.map(h => h.tide), lo = Math.min(...v), hi = Math.max(...v);
  const X = t => t / 23 * W, Y = q => top + bh - (q - lo) / (hi - lo || 1) * bh, P = A.map(h => [X(h.hour), Y(h.tide)]);
  let d = `M${P[0]}`; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], e = P[Math.min(P.length - 1, i + 2)]; d += `C${(b[0] + (c[0] - a[0]) / 6).toFixed(1)} ${(b[1] + (c[1] - a[1]) / 6).toFixed(1)} ${(c[0] - (e[0] - b[0]) / 6).toFixed(1)} ${(c[1] - (e[1] - b[1]) / 6).toFixed(1)} ${c[0].toFixed(1)} ${c[1].toFixed(1)}`; }
  const at = t => { const i = clamp(Math.floor(t), 0, 22); return Y(A[i].tide + (A[i + 1].tide - A[i].tide) * (t - i)); };
  const marks = day.tides.map(t => { const x = X(t.t), y = at(t.t), tx = clamp(x, 36, W - 36); return `<circle class="tdot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6"/><text class="tl2" x="${tx.toFixed(1)}" y="${t.high ? 12 : top + bh + 22}">${t.high ? 'High' : 'Low'}</text><text class="tl" x="${tx.toFixed(1)}" y="${t.high ? 29 : top + bh + 39}">${clockMin(t.t)}</text>`; });
  const bottom = top + bh + 8;
  $('tide').innerHTML = `<svg width="${W}" height="${top + bh + 46}" viewBox="0 0 ${W} ${top + bh + 46}" role="img" aria-label="${day.tides.map(t => (t.high ? 'High' : 'Low') + ' tide around ' + clockMin(t.t)).join(', ')}"><defs><linearGradient id="tg" x2="0" y2="1"><stop stop-color="#45E6D8" stop-opacity=".55"/><stop offset="1" stop-color="#45E6D8" stop-opacity=".04"/></linearGradient></defs><path fill="url(#tg)" d="${d}L${W} ${bottom}L0 ${bottom}Z"/><path class="tline" d="${d}"/>${marks.join('')}</svg>`;
}

/* ---------- screens ---------- */
const pill = r => `<b class="pill p${r === null ? 0 : tier(r)}">${r === null ? '–' : r.toFixed(1)}</b>`;
function render() {
  nameTop();
  if (!inData(state.beach)) return;
  if (!build()) { state.built = null; noForecast(); return; }
  const { spot, days } = cur(), day = today(), L = dayLabel(day.date), w = day.win;
  if (state.hour === null || !day.light.some(h => h.hour === state.hour)) state.hour = defaultHour(day);
  $('msg').hidden = true; for (const id of ['app', 'days', 'tabs']) $(id).hidden = false;
  for (const b of document.querySelectorAll('[data-rider]')) b.setAttribute('aria-pressed', b.dataset.rider === state.rider);
  $('days').innerHTML = days.map(d => `<button data-date="${d.date}" aria-pressed="${d.date === day.date}">${d.date === state.now.date ? 'Today' : dayOf(d.date).name.slice(0, 3)}${pill(d.win ? d.win.best.rating : null)}</button>`).join('');

  const isOn = q => day.date === state.now.date && state.now.hour >= q.from && state.now.hour < q.to, mid = q => isOn(q) ? state.now.hour : q.hs[Math.floor((q.hs.length - 1) / 2)].hour;
  const live = q => isOn(q) ? ', on now' : '';
  const card = (t, q, full) => `<button class="pick t${tier(q.rating)}${full ? ' full' : ''}" data-hour="${mid(q)}"><h2>${t}</h2><span class="t">${shortSpan(q)}</span><span class="r">${pill(q.rating)} ${word(q.rating)}</span><span class="n">${esc(shortWhy(q))}</span></button>`;
  if (!w) $('picks').innerHTML = '<div class="pick full"><h2>Done for today</h2><span class="n">It’s too close to dark to head out. Tap tomorrow to plan ahead.</span></div>';
  else {
    const reasons = [...new Set(day.light.filter(h => h.danger && (day.date !== state.now.date || h.hour >= state.now.hour)).map(h => h.danger.toLowerCase().replace(' for beginners', '')))].join(', ');
    $('picks').innerHTML = (w.out ? `<div class="pick full"><h2>${L === 'Today' ? 'Stay out for the rest of today' : 'Give this day a miss'}</h2><span class="n">Not safe${state.rider === 'beginner' ? ' for beginners' : ''}: ${esc(reasons)}.</span></div>`
      : w.flat ? card(L === 'Today' ? 'Much the same from here' : 'Much the same all day', w.best, true) : card((w.best.rating < 4 ? 'Least bad' : 'Best time') + live(w.best), w.best) + card('Worst time' + live(w.worst), w.worst))
      + `<button class="pick full row" data-hour="${w.big.hour}"><h2>Biggest waves</h2><span class="t">${metres(w.big.face)}</span><span class="n">${sizeWord(w.big.face)} around ${clock(w.big.hour)}</span></button>`;
  }
  showWarning();
  const hot = tropics(spot, dayOf(day.date).m); $('tropic').hidden = !hot.length;
  $('tropicTitle').textContent = hot.map(t => t.title).join(' and ').replace(' and Stinger', ' and stinger') + ': read before you get in';
  $('tropicBody').innerHTML = hot.map(t => `<p><b>${t.title}.</b> ${esc(t.text)} <a href="${t.link}" target="_blank" rel="noopener">Read more</a></p>`).join('');
  $('patrol').innerHTML = `${!spot.url ? '<b>Lifeguards?</b> Check the patrol times before you go.' : spot.patrol ? '<b>Lifeguards</b> in the summer holidays, usually 9 am to 5 pm.' : `<b>No lifeguards</b> on the council list. Closest: ${spot.id === 'cuttagee' ? 'Camel Rock and Tathra' : 'Short Point and Main Beach'}.`} <a href="${spot.url || 'https://beachsafe.org.au/'}" target="_blank" rel="noopener">${spot.url ? 'Check today on Beachsafe' : 'Look it up on Beachsafe'}</a>`;
  $('faceBox').hidden = !spot.picked; $('faceText').textContent = `This beach was worked out from a map. It looks out to the ${compass(spot.face)}.`;
  const away = nowIn(spot.tz).hour !== new Date().getHours();
  $('updated').textContent = 'Forecast loaded ' + new Date(state.data.at).toLocaleString('en-AU', { timeZone: spot.tz, weekday: 'short', hour: 'numeric', minute: '2-digit' }) + (away ? `, ${spot.city} time` : '');
  $('clockNote').hidden = !away; $('clockNote').textContent = `Every time here is ${spot.city} time.`;
  $('stale').hidden = !state.saved;
  tuneBox(); alertBox(); crewBox(); beaches(day.date); renderHour(); tideChart();
}
function warning(day) {
  const hs = day.light.filter(h => day.date !== state.now.date || h.hour >= state.now.hour), bits = [];
  const gust = Math.max(0, ...hs.map(h => h.gust || 0)), sea = Math.max(0, ...hs.map(h => h.sea || 0)), { spot } = cur(), bom = cur().days.indexOf(day) < 3 && state.warnedFor === spot.st ? state.warnings.filter(w => affects(w, spot)).slice(0, 4) : [];
  if (hs.some(h => h.storm)) bits.push('storm risk');
  if (gust >= 60) bits.push(`gusts to ${Math.round(gust)} km/h`);
  if (sea >= 2.5) bits.push(`${metres(sea)} seas`);
  const lost = state.warnFail && cur().days.indexOf(day) < 3; if (!bits.length && !bom.length && !lost) return null;
  const title = bits.length ? 'Rough day: ' + bits.join(', ') : bom.length ? 'BOM: ' + brief(bom[0], spot) : 'BOM warnings didn’t load. Check them here';
  return { title, soft: !bits.length && !bom.length, body: (bits.length ? '<p>Stay off the rocks.</p>' : '') + (bits.length && (lost || state.warnOff) ? '<p>BOM may have official warnings out too.</p>' : lost ? '<p>There could be a surf or storm warning out that this app can’t see right now.</p>' : '') + `<ul>${bom.map(q => `<li><a href="${esc(q.url)}" target="_blank" rel="noopener">BOM: ${esc(brief(q, spot))}</a></li>`).join('') || '<li><a href="https://www.bom.gov.au/' + spot.st.toLowerCase() + '/warnings/index.shtml" target="_blank" rel="noopener">See BOM’s warnings for ' + spot.st + '</a></li>'}</ul>` };
}
function showWarning() {
  const { spot, days } = cur(), go = $('bomGo'); go.hidden = !state.warnOff || days.indexOf(today()) > 2; go.href = `https://www.bom.gov.au/${spot.st.toLowerCase()}/warnings/index.shtml`; go.textContent = `Check BOM warnings for ${spot.st}`;
  const q = warning(today()); $('warn').hidden = !q; $('warn').classList.toggle('soft', !!q && !!q.soft); if (q) { $('warnTitle').textContent = q.title; $('warnBody').innerHTML = q.body; } }
async function loadWarnings() {
  const st = spotNow().st; if (state.warnedFor !== st) { state.warnings = []; state.warnedFor = st; state.warned = state.warnFail = false; }
  try {
    const j = await getJSON('/api/warnings?st=' + st, { tries: 2 }); if (state.warnedFor !== st) return; state.warnFail = false; state.warnOff = !!j.off;
    state.warnings = (Array.isArray(j.warnings) ? j.warnings : []).filter(w => typeof w.title === 'string' && /^https:\/\/([a-z]+\.)?bom\.gov\.au\//.test(w.url));
  } catch (e) { if (state.warnedFor !== st) return; state.warnFail = !state.warnings.length; }
  if (state.built) showWarning();
  state.warned = true; sayHello();
}

function renderHour() {
  const { spot } = cur(), day = today(), h = day.light.find(q => q.hour === state.hour), o = dayOf(day.date);
  const isNow = day.date === state.now.date && h.hour === state.now.hour, at = isNow ? 'now' : 'at ' + clock(h.hour);
  const m = mood(h, day), sky = skyTop(m); document.documentElement.style.setProperty('--sky', sky); $('theme').content = sky;
  if (sea3d) {
    sea3d.set({ mood: m, face: Math.max(.12, h.face), period: h.period, wind: h.wind, off: h.off, code: h.code, hol: breaking(h).hol, day: clamp((h.hour + .5 - day.rise) / (day.set - day.rise), 0, 1), rain: h.rain });
    $('gl').setAttribute('aria-label', `3D view to scale: a ${metres(h.face)} wave next to a 1.7 metre person`); $('scene').innerHTML = ''; roll();
  } else $('scene').innerHTML = scene(h, day);
  $('at').textContent = isNow ? 'Right now' : `${dayLabel(day.date) === 'Today' ? 'Today' : `${o.name.slice(0, 3)} ${o.d} ${MONTHS[o.m].slice(0, 3)}`}, ${clock(h.hour)}`;
  $('rate').textContent = h.rating.toFixed(1); $('hero').className = 'hero t' + tier(h.rating); $('rword').textContent = h.danger || word(h.rating); $('rword').className = 'verdict' + (h.danger ? ' bad' : '');
  $('size').textContent = metres(h.face); $('sword').textContent = sizeWord(h.face);
  const next = day.tides.find(t => t.t > h.hour + (isNow ? state.now.min / 60 : 0)), i = day.all.findIndex(q => q.hour === h.hour), up = next ? next.high : (day.all[i + 1] || h).tide > (day.all[i + 1] ? h : day.all[i - 1]).tide;
  const n = (v, f = Math.round) => num(v) ? f(v) : '–', stat = (icon, k, v, note, g) => `<div class="stat"><span class="orb" style="--a:${icon[0]};--b:${icon[1]}"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${g || icon[2]}</svg></span><div><dt>${k}</dt><dd>${v}</dd><small>${note}</small></div></div>`;
  const wet = h.rain >= .2, sky2 = wet || h.code >= 95 ? 'rain' : h.code >= 3 ? 'cloud' : 'sun';
  $('stats').innerHTML =
    stat(ICON.wind, 'Wind', `${n(h.wind)}<i>km/h</i>`, windWord(h.kind), `<path transform="rotate(${Math.round((h.from + 180) % 360)} 12 12)" fill="#fff" stroke-width="1.5" d="M12 2.5L18.5 20L12 16L5.500 20Z"/>`) +
    stat(ICON.gust, 'Gusts', `${n(h.gust)}<i>km/h</i>`, h.gust >= 45 ? 'Strong' : h.gust >= 28 ? 'Gusty' : 'Light') +
    stat(ICON.water, 'Water', `${n(h.sst)}°`, num(h.sst) ? suit(h.sst) : 'No reading') +
    stat(ICON[sky2], 'Air', `${n(h.air)}°`, wet ? 'Rain' : h.code >= 95 ? 'Storm risk' : h.code >= 3 ? 'Cloudy' : 'Clear') +
    stat(ICON.tide, 'Tide', num(h.tide) ? (up ? 'Rising' : 'Falling') : '–', next ? `${next.high ? 'High' : 'Low'} ${clockMin(next.t)}` : 'Turns after midnight', `<path d="M2 18c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><path d="${up ? 'M12 13V3M8 7l4-4 4 4' : 'M12 3v10M8 9l4 4 4-4'}"/>`) +
    stat(ICON.gap, 'Wave gap', `${n(h.period)}<i>sec</i>`, gapWord(h.period)) +
    stat(ICON.sea, 'Out at sea', `${n(h.sea, v => v.toFixed(1))}<i>m</i>`, h.sea >= 2.5 ? 'Big' : h.sea >= 1.5 ? 'Bumpy' : 'Calm') +
    stat(ICON.uv, 'UV', n(h.uv), num(h.uv) ? uvWord(Math.round(h.uv)) : 'No reading');
  dayBars(); waveCard(h, at); hourRows();
  const s = shark(spot, h, day, o.m), q = whale(spot, h, o.m);
  $('sharkTitle').textContent = `Shark chance ${at}`; $('sharkLabel').textContent = s.label;
  $('sharkMeter').style.setProperty('--c', ['', '', '#58DB9E', '#FFCB47', '#FF8A5B', '#E8455F'][s.n]);
  $('sharkMeter').innerHTML = [1, 2, 3, 4, 5].map(k => `<i class="${k <= s.n ? 'on' : ''}"></i>`).join(''); $('sharkMeter').setAttribute('aria-label', `${s.n} out of 5`);
  $('sharkWhy').innerHTML = s.reasons.map(r => `<li>${esc(r)}</li>`).join('');
  $('whaleTitle').textContent = `Whale chance in ${MONTHS[o.m]}`; $('whaleLabel').textContent = q.label;
  $('whaleWhy').innerHTML = [q.season, q.look].map(r => `<li>${esc(r)}</li>`).join('');
  $('lookouts').hidden = !q.lookouts; $('lookouts').textContent = `Good lookouts: ${q.lookouts}.`;
  const [st, su] = sharkInfo(spot); $('sharkGo').textContent = st; $('sharkGo').href = su;
  $('whaleBars').innerHTML = q.year.map((v, k) => `<span class="${k === o.m ? 'on' : ''}"><i style="height:${8 + v * 15}px"></i>${MONTHS[k][0]}</span>`).join('');
}
let showOld = false;
function hourRows() {
  const day = today(), isT = day.date === state.now.date, max = Math.max(1.5, ...day.light.map(h => h.face)), w = day.win;
  const rows = day.light.filter(h => !isT || showOld || h.hour >= state.now.hour || h.hour === state.hour);
  $('hoursTitle').textContent = 'Hour by hour, ' + (dayLabel(day.date) === 'Today' ? 'today' : dayLabel(day.date) === 'Tomorrow' ? 'tomorrow' : dayLabel(day.date));
  $('earlier').hidden = !isT || rows.length === day.light.length && !showOld; $('earlier').textContent = showOld ? 'Hide earlier hours' : 'Show earlier hours';
  $('hours').innerHTML = rows.map(h => {
    const on = h.hour === state.hour, now = isT && h.hour === state.now.hour, zone = !w || w.flat || w.out ? '' : w.best.hs.includes(h) ? 'best' : w.worst.hs.includes(h) ? 'worst' : '', q = zone && w[zone].hs.find(x => rows.includes(x) && !(isT && x.hour === state.now.hour)), tag = now ? 'Now' : q === h ? (zone === 'best' ? 'Best' : 'Worst') : '', b = on ? breaking(h) : null;
    return `<div class="${zone ? 'z' + zone + ' ' : ''}${on ? 'sel' : ''}${isT && h.hour < state.now.hour ? ' old' : ''}"><button class="hrow" data-row="${h.hour}" aria-expanded="${on}"><span class="h">${tag ? `<span class="tagline${now ? ' now' : tag === 'Worst' ? ' bad' : ''}">${tag}</span>` : ''}${clock(h.hour)}</span>${pill(h.rating)}<span class="w">${metres(h.face)}<i style="width:${Math.max(4, h.face / max * 100).toFixed(0)}%"></i></span><span class="v">${arrow(h, 18)}${Math.round(h.wind)}</span><span class="d">${num(h.air) ? Math.round(h.air) + '°' : '–'}</span></button>${on ? `<div class="xtra"><span>Water<b>${num(h.sst) ? Math.round(h.sst) + '°' : '–'}</b></span><span>Gusts<b>${Math.round(h.gust)} km/h</b></span><span>Wave gap<b>${Math.round(h.period)} sec</b></span><span>UV<b>${num(h.uv) ? Math.round(h.uv) : '–'}</b></span><span class="all">Waves<b>${b.name}${['chop', 'storm', 'flat', 'big'].includes(b.kind) ? '' : ', ' + b.where}</b></span></div>` : ''}</div>`;
  }).join('');
}
function beaches(date) {
  const rows = state.built.map(b => ({ b, d: b.days.find(x => x.date === date) })).filter(r => r.d && r.d.win), L = dayLabel(date), low = L === 'Today' ? 'today' : L === 'Tomorrow' ? 'tomorrow' : 'on ' + L;
  const top = rows.length ? rows.reduce((a, r) => r.d.win.best.rating > a.d.win.best.rating ? r : a) : null, bw = top && top.d.win;
  $('coastTitle').textContent = 'Best beach ' + low;
  $('lead').innerHTML = !top ? '<p class="soft">Too close to dark. Pick another day above.</p>' : bw.out || bw.best.rating < 2 ? `<div class="lead t1">${pill(bw.best.rating)}<span><b>Nowhere is worth it</b>Pick another day above</span></div>` : `<button class="lead t${tier(bw.best.rating)}" data-beach="${top.b.spot.id}">${pill(bw.best.rating)}<span><b>${esc(top.b.spot.name)}</b>${shortSpan(bw.best)}, ${shortWhy(bw.best).toLowerCase()}</span></button>`;
  $('coast').innerHTML = rows.map(({ b, d }) => { const q = d.win, face = q.best.hs.reduce((s, h) => s + h.face, 0) / q.best.hs.length; return `<li><button data-beach="${b.spot.id}" aria-current="${b.spot.id === state.beach}">${pill(q.best.rating)}<span><b>${esc(b.spot.name)}</b>${b.spot.learn ? 'Good for learners' : esc([b.spot.place, b.spot.st !== cur().spot.st ? b.spot.st : ''].filter(Boolean).join(', '))}</span><span class="x"><b>${metres(face)}</b>${q.out ? 'Stay out' : shortSpan(q.best)}</span></button></li>`; }).join('');
  let best = null, big = null;
  for (const b of state.built) for (const d of b.days) if (d.win) { if (!best || d.win.best.rating > best.v) best = { v: d.win.best.rating, b, d }; if (!big || d.win.big.face > big.v) big = { v: d.win.big.face, b, d }; }
  const go = (o, t, v, s) => `<button class="pick full row" data-beach="${o.b.spot.id}" data-date="${o.d.date}"><h2>${t}</h2><span class="t">${v}</span><span class="n">${esc(o.b.spot.name)}, ${s}</span></button>`;
  $('week').innerHTML = best ? go(best, 'Best session', pill(best.v), `${dayLabel(best.d.date)} ${shortSpan(best.d.win.best)}`) + go(big, 'Biggest waves', metres(big.v), `${dayLabel(big.d.date)} ${clock(big.d.win.big.hour)}`) : '';
}
function setHour(h) { if (h === state.hour) return; state.hour = h; renderHour(); }

/* ---------- tabs ---------- */
const TABS = ['surf', 'hours', 'beaches', 'wild', 'more'];
function tab() {
  const t = TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'surf';
  for (const s of document.querySelectorAll('[data-tab]')) s.hidden = s.dataset.tab !== t;
  for (const a of $('tabs').children) a.getAttribute('href') === '#' + t ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  window.scrollTo(0, 0); if (state.built) { dayBars(); tideChart(); roll(); }
}

/* ---------- your own wave size fix, kept on this phone ---------- */
function tuneBox() {
  const { spot } = cur(), v = state.tune[spot.id] || 1, pc = Math.round((v - 1) * 100), show = state.date === state.now.date;
  $('tune').hidden = !show && !pc;
  $('tuneAsk').hidden = !show;
  $('tuneText').textContent = pc ? `${spot.name} waves are set ${Math.abs(pc)}% ${pc < 0 ? 'smaller' : 'bigger'} on this phone.` : '';
  $('tuneReset').hidden = !pc;
}
function setTune(by) {
  const id = state.beach, v = by ? clamp(Math.round((state.tune[id] || 1) * 100 + by) / 100, .6, 1.6) : 1;
  if (v === 1) delete state.tune[id]; else state.tune[id] = v;
  store.set('tune', state.tune); render();
  if (state.alerts && state.alerts.beach === id) saveAlerts(true).catch(() => { });
}

/* ---------- share ---------- */
async function share() {
  const { spot } = cur(), d = today(), w = d.win, L = dayLabel(d.date), url = `${location.origin}/?beach=${spot.id}${spot.picked ? '&n=' + encodeURIComponent(spot.name) : ''}&date=${d.date}`;
  const text = !w || w.out ? `${spot.name}, ${L}: give it a miss.` : `${spot.name}, ${L}: best surf ${span(w.best)}, ${w.best.rating.toFixed(1)} out of 10. ${why(w.best, state.rider, false)}`;
  try {
    if (navigator.share) await navigator.share({ title: 'SurfNod', text, url });
    else { await navigator.clipboard.writeText(text + ' ' + url); say('Copied. Paste it to a mate.'); }
  } catch (e) { if (e.name !== 'AbortError') say('Sharing isn’t working here. You can copy the web address instead.'); }
}
let sayT; function say(t) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(sayT); sayT = setTimeout(() => { el.hidden = true; }, 4500); }

/* ---------- alerts at 6 pm the day before ---------- */
const canAlert = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const MIN = { 4: 'Okay or better', 6: 'Good or better', 8: 'Cracking only' };
const post = async body => { const r = await fetch('/api/alerts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw new Error('HTTP ' + r.status); };
function alertBox() {
  const { spot } = cur(), a = state.alerts, on = a && (lookup(a.beach) || { name: a.name || 'your beach' }), same = on && a.beach === spot.id && a.rider === state.rider && a.min === +$('min').value;
  $('alertText').textContent = !canAlert ? 'This browser can’t show alerts. On Android, open the app in Chrome. On iPhone, add it to your Home Screen first.'
    : on ? `On for ${on.name}, ${a.rider}, ${MIN[a.min].toLowerCase()}. If tomorrow makes the cut, you’ll hear at 6 pm.` : 'Get a message at 6 pm if tomorrow is worth getting up for.';
  $('alertPick').hidden = !canAlert;
  $('alertOn').hidden = !canAlert || same; $('alertOn').textContent = on ? `Switch to ${spot.name}, ${state.rider}` : `Turn on for ${spot.name}`;
  $('alertOff').hidden = !on;
}
async function saveAlerts(quiet) {
  const prev = state.alerts, next = quiet ? prev : { id: prev ? prev.id : crypto.randomUUID(), beach: state.beach, name: spotNow().name, rider: state.rider, min: +$('min').value };
  const reg = await navigator.serviceWorker.ready, key = (await getJSON('/api/alerts')).key;
  const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  let sub = await reg.pushManager.getSubscription();
  if (sub && sub.options.applicationServerKey && String(new Uint8Array(sub.options.applicationServerKey)) !== String(raw)) { await sub.unsubscribe(); sub = null; }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
  const spot = lookup(next.beach); await post({ op: 'on', ...next, ...(spot && spot.picked ? { spot } : {}), tune: state.tune[next.beach] || 1, sub: sub.toJSON() });
  state.alerts = next; store.set('alerts', next);
}
async function alertsOn() {
  if (await Notification.requestPermission() !== 'granted') { say('Notifications are blocked. Allow them for this app in your phone settings, then try again.'); return; }
  $('alertOn').disabled = true;
  try { await saveAlerts(); say('Alerts are on.'); } catch (e) { console.warn(e); say('Alerts didn’t turn on. Try again in a minute.'); }
  $('alertOn').disabled = false; alertBox();
}
async function alertsOff() {
  const a = state.alerts; $('alertOff').disabled = true;
  try {
    await post({ op: 'off', id: a.id });
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (sub) await sub.unsubscribe();
    state.alerts = null; store.set('alerts', null); say('Alerts are off.');
  } catch (e) { say('Alerts didn’t turn off. Check your internet and try again.'); }
  $('alertOff').disabled = false; alertBox();
}

/* ---------- names and hellos ---------- */
const crew = (() => { const c = store.get('people'); return c && Array.isArray(c.list) ? { on: c.on | 0, list: c.list.filter(p => p && typeof p.name === 'string').slice(0, 8) } : { on: 0, list: [], fresh: true }; })();
if (!crew.list[crew.on]) crew.on = 0;
const me = () => crew.list[crew.on] || null, saveCrew = () => store.set('people', { on: crew.on, list: crew.list });
function keepChoices() { if (state.beach) store.set('beach', state.beach); store.set('rider', state.rider); if (me()) { if (state.beach && !state.guest) me().beach = state.beach; me().rider = state.rider; saveCrew(); } }
function useChoices() { const p = me(), at = p ? p.beach : store.get('beach'); state.guest = null; if (lookup(at)) state.beach = at; if (p && Object.hasOwn(SIZE, p.rider || '')) state.rider = p.rider; }
useChoices(); if (known(link.get('beach'))) { state.beach = link.get('beach'); state.guest = known(state.beach); }
let asking = null, hiT = 0, hiAt = 0;
const behind = on => { for (const e of [$('top'), $('app'), $('tabs'), $('msg')]) e.inert = on; };
function askName(why) {   // 'first', 'add' or 'edit'
  asking = why; clearTimeout(hiT); $('hi').hidden = true; $('nameForm').hidden = false; $('hello').className = 'hello'; $('hello').hidden = false; behind(true);
  $('ask').textContent = why === 'add' ? 'What’s your mate’s name?' : why === 'edit' ? 'What should I call you?' : 'What’s your name?';
  $('name').value = why === 'edit' && me() ? me().name : ''; $('nameSkip').textContent = why === 'first' ? 'Skip' : 'Cancel'; $('nameGo').textContent = why === 'edit' ? 'Save' : 'Let’s go';
  if (why !== 'first') $('name').focus();
}
function closeHello() {
  clearTimeout(hiT); if ($('hello').hidden) return; $('hello').classList.add('bye'); behind(false);
  setTimeout(() => { if ($('hello').classList.contains('bye')) $('hello').hidden = true; }, still.matches ? 0 : 420);
  if (!guided) { guided = true; setTimeout(offer, 1100); }
}
let guided = false;
function offer() {   // the install guide waits until the app is showing and nothing else is on top
  if (!$('hello').hidden && !$('hello').classList.contains('bye') || asking || link.get('date')) { guided = false; return; }
  if (!state.built || $('find').open) { setTimeout(offer, 700); return; }
  offerGuide();
}
function hello(first) {
  asking = null; $('nameForm').hidden = true; $('hi').hidden = false; $('hello').className = 'hello'; $('hello').hidden = false; behind(true); hiAt = Date.now();
  $('hi1').textContent = me() && me().name ? (first ? `Hello ${me().name}.` : '') : 'Hello.'; $('hi2').textContent = '';
  hello.first = first; hiT = setTimeout(closeHello, 9000); sayHello();
}
function sayHello() {   // waits for the forecast so the message can be true
  if ($('hello').hidden || asking || $('hi').hidden || $('hi2').textContent) return;
  const name = me() ? me().name : '';
  if (!state.built) { if (!$('hi1').textContent) $('hi1').textContent = `Hello ${name}.`; return; }
  if (!hello.first && !state.warned && Date.now() - hiAt < 2500) { setTimeout(sayHello, 250); return; }   // never say it's great before checking for warnings
  const days = cur().days, d = days.find(q => q.date === state.now.date), w = d && d.win, live = d ? d.light.filter(h => h.hour >= state.now.hour) : [];
  const next = days.find(q => q.date > state.now.date && q.win && !q.win.out && q.win.best.rating >= 6 && q.win.best.rating > (w && !w.out ? w.best.rating : 0) + 1);
  const croc = tropics(cur().spot, dayOf(state.now.date).m).some(t => t.kind === 'croc');
  const mode = croc && w && !w.out ? 'croc' : !w ? 'later' : w.out || live.some(h => h.danger && h.danger !== 'Too big for beginners' && h.danger !== 'Too windy for beginners') && w.best.rating < 6 ? 'danger' : state.warnings.some(q => q.surf && affects(q, cur().spot)) ? 'warn' : w.best.rating >= 8 ? 'great' : w.best.rating >= 6 ? 'good' : w.best.rating >= 4 ? 'okay' : 'poor';
  const g = greet({ name, st: cur().spot.st, hour: state.now.hour, first: hello.first, beach: cur().spot.name, span: !w ? '' : state.now.hour >= w.best.from && state.now.hour < w.best.to ? `now until ${clock(w.best.to)}` : span(w.best), rating: w ? w.best.rating.toFixed(1) : '', state: mode, next: next && { day: dayLabel(next.date), rating: next.win.best.rating.toFixed(1) }, last: store.get('said') || [] });
  store.set('said', g.used); $('hi1').textContent = g.hi; $('hi2').textContent = g.line;
  clearTimeout(hiT); hiT = setTimeout(closeHello, hello.first ? 5200 : 2600 + g.line.length * 22);
}
function crewBox() {
  const p = me(); $('yo').hidden = !(p && p.name); $('yo').textContent = p && p.name ? 'Hello ' + p.name : '';
  $('names').innerHTML = crew.list.map((q, i) => `<button data-who="${i}" aria-pressed="${i === crew.on}">${esc(q.name || 'No name')}</button>`).join('');
  $('addName').hidden = crew.list.length >= 8; $('editName').textContent = p && p.name ? 'Change name' : 'Add my name';
  $('dropName').hidden = crew.list.length < 2; $('dropName').textContent = p ? `Remove ${p.name || 'this person'}` : '';
}
function saveName(e) {
  e.preventDefault(); const n = cleanName($('name').value); if (!n) { $('name').focus(); $('name').placeholder = 'Type a name'; return; }
  const was = asking, first = was !== 'edit';
  if (was === 'edit' && me()) me().name = n; else if (was === 'first' && me() && !me().name) me().name = n;
  else { if (state.guest && was === 'first') { remember(state.guest); state.guest = null; } crew.list.push({ name: n, beach: was === 'add' ? null : state.beach, rider: was === 'add' ? 'beginner' : state.rider }); crew.on = crew.list.length - 1; }
  saveCrew(); $('name').blur(); crewBox();
  if (was === 'add') askBeach(`Where does ${n} surf?`, first); else settle(first);
}
/* a name is in: show their beach, or ask for one */
function settle(first) {
  if (!state.beach) { askBeach(me() && me().name ? `Where do you surf, ${me().name}?` : 'Where do you surf?', first); return; }
  state.hour = null; if (inData(state.beach)) render(); else load(); if (location.hash) location.hash = 'surf'; hello(first);
}
function askBeach(title, first) {
  asking = 'beach'; $('nameForm').hidden = true;
  findBeach({ title, must: !state.beach, mine: [], spot: null, done(spot) { asking = null; if (spot) choose(spot, { fresh: true }); else keepChoices(); if (location.hash) location.hash = 'surf'; hello(first); } });
}
const changeBeach = () => findBeach({ title: 'Pick a beach', mine: !spotNow() || mine.some(s => s.id === state.beach) ? mine : [spotNow(), ...mine], spot: spotNow(), done(spot) { if (spot) { choose(spot, { fresh: true }); location.hash && location.hash !== '#surf' ? location.hash = 'surf' : window.scrollTo(0, 0); } }, drop(id) { mine = mine.filter(s => s.id !== id); saveMine(); return mine; } });
function refix(face) {   // the map had this beach facing the wrong way
  const old = spotNow(); findBeach({ title: old.name, mine, spot: old, fix: old, done(spot) {
    if (!spot || spot.id === old.id) return;
    mine = mine.filter(s => s.id !== old.id); for (const p of crew.list) if (p.beach === old.id) p.beach = spot.id;
    if (state.tune[old.id]) { state.tune[spot.id] = state.tune[old.id]; delete state.tune[old.id]; store.set('tune', state.tune); }
    const told = state.alerts && state.alerts.beach === old.id; choose(spot, { fresh: true });
    if (told) { state.alerts = { ...state.alerts, beach: spot.id }; saveAlerts(true).catch(() => { }); }
  } });
}
function skipName() {
  const was = asking; asking = null; if (was !== 'first') { closeHello(); return; }
  if (!me()) { if (state.guest) { remember(state.guest); state.guest = null; } crew.list.push({ name: '', beach: state.beach, rider: state.rider }); crew.on = 0; } saveCrew(); crewBox();
  if (state.beach) closeHello(); else settle(true);
}
function switchTo(i) { if (!crew.list[i]) return; crew.on = i; saveCrew(); state.beach = null; useChoices(); crewBox(); settle(false); }

/* the beach name up top, made to fit */
function nameTop() {
  const el = $('beachName'), s = spotNow(); el.textContent = s ? s.name : 'SurfNod'; $('beachBtn').setAttribute('aria-label', s ? `Change beach. Now ${s.name}` : 'Pick a beach');
  const text = document.createRange(); text.selectNodeContents(el); el.style.overflow = 'visible'; el.className = '';
  for (const c of ['m', 's', 'xs']) if (text.getBoundingClientRect().width > el.getBoundingClientRect().width + .02) el.className = c;
  el.style.overflow = '';
}
const screen = on => { for (const id of ['app', 'days', 'tabs']) $(id).hidden = !on; $('msg').hidden = on; };
function noForecast() {
  if (!asking) closeHello(); screen(false); $('retry').hidden = true; $('elsewhere').hidden = false;
  $('msgText').textContent = `There’s no wave forecast for ${spotNow().name}. It’s probably too sheltered from the ocean.`;
}
function fail() {
  if (!asking) closeHello();
  if (inData(state.beach)) { state.saved = true; render(); return; }
  nameTop(); screen(false); $('elsewhere').hidden = !spotNow();
  $('msgText').textContent = window.self !== window.top ? 'This preview can’t reach the forecast. Open the app from its own web address to see live numbers.' : 'The forecast didn’t load. Check your internet and try again.';
  $('retry').hidden = false;
}
async function load(force, spots) {
  const spot = spotNow(); if (!spot || (state.busy && !spots)) return;
  loadWarnings();
  const old = state.data || store.get('data'), nowDate = nowIn(spot.tz).date, usable = goodData(old) && old.at && old.wx[0].daily.time.some(t => t >= nowDate);
  if (usable && old.spots.some(s => s.id === spot.id)) { state.data = old; state.saved = false; render(); sayHello(); if (!force && Date.now() - old.at < 30 * 60e3) return; }
  const list = spots || (usable && inData(spot.id) ? old.spots.map(s => known(s.id) || s) : group(spot)), job = state.job = (state.job || 0) + 1;   // a newer pick beats an older one
  state.busy = true; $('refresh').disabled = true; $('refresh').textContent = 'Loading…';
  if (!inData(spot.id)) { state.built = null; nameTop(); screen(false); $('retry').hidden = $('elsewhere').hidden = true; $('msgText').textContent = `Checking the swell at ${spot.name}…`; }
  try { const d = await fetchAll(list); if (job !== state.job) return; state.data = d; state.saved = false; store.set('data', d); render(); sayHello(); }
  catch (e) { if (job === state.job) { console.warn(e); fail(); } }
  finally { if (job === state.job) { state.busy = false; $('refresh').disabled = false; $('refresh').textContent = 'Refresh'; } }
}

function start() {
  setupFind(); for (const id of ['beachBtn', 'moreBeaches', 'elsewhere']) $(id).addEventListener('click', changeBeach); $('faceFix').addEventListener('click', refix);
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.rider) { state.rider = b.dataset.rider; keepChoices(); render(); return; }
    if (b.dataset.beach) { choose(lookup(b.dataset.beach) || state.data.spots.find(q => q.id === b.dataset.beach), { date: b.dataset.date }); if (location.hash && location.hash !== '#surf') location.hash = 'surf'; else window.scrollTo(0, 0); return; }
    if (b.dataset.date) { state.date = b.dataset.date; state.hour = null; render(); const c = $('days').querySelector('[aria-pressed=true]'); if (c) { c.focus({ preventScroll: true }); c.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } return; }
    if (b.dataset.who) { switchTo(+b.dataset.who); return; }
    if (b.id === 'earlier') { showOld = !showOld; hourRows(); return; }
    if (b.dataset.row) { const y = b.getBoundingClientRect().top; setHour(+b.dataset.row); const nb = document.querySelector(`[data-row="${b.dataset.row}"]`); window.scrollBy(0, nb.getBoundingClientRect().top - y); nb.focus({ preventScroll: true }); return; }
    if (b.dataset.hour) { setHour(+b.dataset.hour); window.scrollTo(0, 0); return; }
    if (b.id === 'tuneOk') { say('Good to know. Nothing changed.'); return; }
    if (b.id === 'tuneReset') { setTune(0); return; }
    if (b.dataset.tune) { setTune(+b.dataset.tune); say(`Changed. Tap again if it’s still ${+b.dataset.tune < 0 ? 'smaller' : 'bigger'}.`); return; }
  });
  const el = $('line'); let drag = false;
  const pick = e => { const r = el.getBoundingClientRect(), L = today().light; setHour(L[clamp(Math.floor((e.clientX - r.left) / r.width * L.length), 0, L.length - 1)].hour); };
  el.addEventListener('pointerdown', e => { drag = true; pick(e); });
  el.addEventListener('pointermove', e => { if (drag) pick(e); });
  for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, () => { drag = false; });
  el.addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!d) return;
    e.preventDefault(); const L = today().light, i = L.findIndex(h => h.hour === state.hour); setHour(L[clamp(i + d, 0, L.length - 1)].hour);
  });
  if (state.alerts) $('min').value = state.alerts.min;
  $('min').addEventListener('change', alertBox); $('alertOn').addEventListener('click', alertsOn); $('alertOff').addEventListener('click', alertsOff);
  $('share').addEventListener('click', share);
  addEventListener('hashchange', tab); tab();
  $('refresh').addEventListener('click', () => load(true)); $('retry').addEventListener('click', () => load(true));
  let w = innerWidth; addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; nameTop(); if (state.built) { dayBars(); tideChart(); } } });
  setInterval(() => {
    if (!state.built || document.hidden) return; const was = state.now, n = nowIn(cur().spot.tz); if (n.min === was.min && n.hour === was.hour) return;
    if (n.hour === was.hour && n.date === was.date) { state.now = n; dayBars(); return; }
    if (state.hour === was.hour && state.date === was.date) state.hour = null; render();
  }, 20e3);
  document.addEventListener('visibilitychange', () => { roll(); if (!document.hidden) load(false); });
  still.addEventListener('change', roll);
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && window.self === window.top) navigator.serviceWorker.register('./sw.js').catch(() => { });
  $('nameForm').addEventListener('submit', saveName); $('nameSkip').addEventListener('click', skipName); $('hi').addEventListener('click', closeHello);
  $('addName').addEventListener('click', () => askName('add')); $('editName').addEventListener('click', () => askName('edit'));
  $('dropName').addEventListener('click', () => { const n = me().name || 'them'; crew.list.splice(crew.on, 1); crew.on = 0; saveCrew(); useChoices(); state.hour = null; if (inData(state.beach)) render(); else load(); crewBox(); say(`Removed ${n}.`); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('hello').hidden && !$('find').open) asking ? skipName() : closeHello(); });
  crewBox(); setupInstall({ store, say, onClose() { if (!me() && !asking) askName('first'); } });
  nameTop(); if (document.fonts) document.fonts.load('23px Bowlby').then(nameTop).catch(() => { });   // measure again once the lettering is in
  if (link.has('install')) { history.replaceState(null, '', location.pathname + location.hash); if (!installed()) { guided = true; openGuide('samsung'); load(); return; } }   // sent over from Samsung Internet
  const shared = readId(link.get('beach')) && !lookup(link.get('beach'));
  if (shared) fromLink(link.get('beach'), label(link.get('n'), 'A mate’s beach')).then(q => { if (q) { state.guest = q; state.beach = q.id; state.hour = null; } }).catch(() => { }).then(begin); else begin();
}
function begin() {
  if (!me()) askName('first'); else if (!state.beach) settle(true); else if (!link.get('date')) hello(false);
  load();
}
start();
