import { agree, TIDES, breaking, known, near, cleanSpot, readId, label, MONTHS, SIZE, clamp, num, word, sizeWord, compass, metres, clock, clockMin, span, shortSpan, shortWhy, esc, suit, uvWord, windWord, tier, nowIn, dayOf, why, shark, sharkInfo, whale, tropics, affects, brief, getJSON, openMeteo, goodData, spotQuery, buildAll } from './model.js';
import { findBeach, fromLink, setupFind } from './find.js';
import { installed, offerGuide, openGuide, setupInstall } from './install.js';
import { createScene } from './scene3d.js';
import { drawMap } from './map.js';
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
const state = { data: null, warnings: [], tune: store.get('tune') || {}, tide: store.get('tide') || {}, alerts: store.get('alerts'), beach: null, guest: null, rider: store.get('rider') || 'beginner', date: link.get('date'), hour: null, built: null, saved: false, busy: false };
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
  const soon = new Date(Date.parse(now.date + 'T00:00Z') + 864e5).toISOString().slice(0, 10);   // warnings cover today and tomorrow
  state.built = buildAll(state.data, state.rider, state.tune, nowIn, { tide: state.tide, warned: (s, date) => date <= soon && state.warnedFor === s.st && state.warnings.some(q => q.surf && affects(q, s)) });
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
  if (d.win && d.win.out) { const bad = d.win.best.hs.find(h => h.rating === d.win.best.rating && (d.date !== n.date || h.hour >= n.hour)) || d.light.find(h => h.danger); if (bad) return bad.hour; }   // a day to stay out opens on why
  if (d.win) return d.win.best.hs.find(h => h.rating === d.win.best.rating && (d.date !== n.date || h.hour >= n.hour) || h === d.win.best.hs[d.win.best.hs.length - 1]).hour;
  return d.light[d.light.length - 1].hour;
}
const dayLabel = date => {
  const n = state.now.date; if (date === n) return 'Today';
  const t = new Date(Date.parse(n + 'T00:00Z') + 864e5).toISOString().slice(0, 10);
  return date === t ? 'Tomorrow' : dayOf(date).name;
};

/* ---------- the sea ---------- */
/* the moving 3D sea, or a still picture of it on phones that can't do 3D */
let sea3d = null; const still = matchMedia('(prefers-reduced-motion: reduce)'), wide = matchMedia('(min-width:700px),(max-height:520px) and (min-width:560px)');
try { sea3d = createScene($('gl'), { scale: store.get('scale3', 1), learnt: k => store.set('scale3', k) }); } catch (e) { console.warn(e); }
const flatSea = () => { sea3d = null; $('gl').hidden = true; $('flat').hidden = false; };
if (!sea3d) flatSea(); else $('gl').addEventListener('webglcontextlost', () => { sea3d.stop(); flatSea(); showSea(lastSea); });
let lastSea = null, covered = false, seaKey = '', seaCut = 0;
const onSurf = () => !document.querySelector('[data-tab=surf]').hidden;
/* where the horizon sits, and how much of the sea shows above the panel: the rest isn't drawn, so phones stay cool */
const fit = () => { if (!sea3d) return; const part = wide.matches || !$('hello').hidden || !$('msg').hidden || $('app').hidden ? 1 : Math.min(1, ($('hero').offsetHeight + 12) / Math.max(1, $('sea').offsetHeight)); sea3d.frame(wide.matches ? .56 : .46, part); };
function roll() { fit(); if (sea3d && still.matches && lastSea && onSurf()) sea3d.set(lastSea, true); if (sea3d) !document.hidden && !still.matches && (onSurf() && !covered || wide.matches || !$('hello').hidden || !$('msg').hidden) ? sea3d.start() : sea3d.stop(); }
const mood = (h, day) => h.rain >= .2 || h.code >= 95 ? 'rain' : h.hour < day.rise + 1 ? 'dawn' : h.hour + 1 > day.set - .5 ? 'dusk' : h.code >= 3 ? 'cloud' : 'clear';
function showSea(o) {
  lastSea = o; if (!o) return; const words = `A ${metres(o.face)} wave breaking, to scale`;
  if (sea3d && sea3d.running && seaKey && o.key && seaKey !== o.key && !still.matches) {   // another day or beach: a quick fade, then a wave on its way in
    $('gl').animate([{ opacity: 1 }, { opacity: 0, offset: .4 }, { opacity: 1 }], 460); clearTimeout(seaCut); seaCut = setTimeout(() => sea3d && sea3d.cut(), 180);
  }
  seaKey = o.key || seaKey;
  if (sea3d) { fit(); sea3d.set(o, still.matches); $('gl').setAttribute('aria-label', words); roll(); }
  else { const sky = o.off < 0 && o.wind >= 20 ? { cloud: 'rough', clear: 'windy' }[o.mood] || o.mood : o.mood; $('flat').style.backgroundImage = `url(sea-${sky}${o.face >= 1.7 ? '-big' : ''}.webp)`; $('flat').setAttribute('aria-label', `The sea with ${metres(o.face)} waves`); }
}
/* before there is a forecast: a clean little wave in the light it is outside right now */
{ const h = new Date().getHours(); showSea({ mood: h < 7 ? 'dawn' : h >= 18 ? 'dusk' : 'clear', face: 1.5, period: 11, wind: 8, off: 1, code: 1, hol: .8, day: h < 7 ? .03 : h >= 18 ? .97 : .4, rain: 0 }); }

const arrow = h => `<svg class="${h.kind === 'onshore' ? 'on' : h.kind === 'offshore' ? 'off' : ''}" viewBox="-10 -10 20 20" aria-hidden="true"><path transform="rotate(${Math.round((h.from + 180) % 360)})" d="M0 -9L6.500 7.500L0 3.500L-6.500 7.500Z"/></svg>`;
const smooth = P => { let d = `M${P[0][0].toFixed(1)} ${P[0][1].toFixed(1)}`; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], m = (a[0] + b[0]) / 2; d += `C${m.toFixed(1)} ${a[1].toFixed(1)} ${m.toFixed(1)} ${b[1].toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`; } return d; };

/* ---------- the day as a line on the water: the higher it is, the better the surf ---------- */
const LINE = { top: 14, base: 100, h: 156 }, PAD = 24;
let drawn = null, tween = 0;
function windowsOf(day) {   // the stretches worth marking on the line, and what to call them
  const L = day.light, w = day.win, isT = day.date === state.now.date, nowH = isT ? state.now.hour : -1, at = h => L.findIndex(q => q.hour === h), out = []; if (!w) return out;
  if (w.out) {
    let run = null, best = null; L.forEach((h, k) => { if (h.danger && h.hour >= nowH) { if (!run) out.push(run = { a: k, n: 0, c: 'poor' }); run.n++; if (!best || run.n > best.n) best = run; } else run = null; });
    if (best) best.text = `Not safe ${shortSpan({ from: L[best.a].hour, to: L[best.a].hour + best.n })}`; return out;
  }
  if (w.flat) return out;
  const bad = w.worst.hs.some(h => h.danger) || w.worst.rating < 4;
  out.push({ a: at(w.best.from), n: w.best.hs.length, c: 'best', text: `${w.best.rating < 4 ? 'Least bad' : 'Best'} ${shortSpan(w.best)}` });
  if (bad) out.push({ a: at(w.worst.from), n: w.worst.hs.length, c: 'poor', text: `Worst ${shortSpan(w.worst)}` });
  else if (w.best.rating - w.worst.rating >= 1.2) out.push({ a: at(w.worst.from), n: w.worst.hs.length, c: 'weak', text: `Weakest ${shortSpan(w.worst)}` });   // still a good time, so no red
  return out;
}
function dayLine(ratings) {
  const day = today(), L = day.light, W = Math.max(280, Math.round($('line').clientWidth || innerWidth)), n = L.length, isT = day.date === state.now.date, nowH = isT ? state.now.hour + state.now.min / 60 : -1;
  const R = ratings || L.map(h => h.rating), X = k => PAD + k * (W - 2 * PAD) / (n - 1), Y = r => LINE.base - r / 10 * (LINE.base - LINE.top), P = R.map((r, k) => [X(k), Y(r)]), i = L.findIndex(h => h.hour === state.hour), f = v => v.toFixed(1), out = [];
  const full = smooth([[-8, P[0][1]], ...P, [W + 8, P[n - 1][1]]]);
  out.push(`<path class="lbody" d="${full}V${LINE.h + 2}H-8Z"/><path class="lbase" d="${full}"/>`);
  const past = isT ? L.filter(h => h.hour < state.now.hour).length : 0; if (past > 0) out.push(`<path class="lpast" d="${smooth([[-8, P[0][1]], ...P.slice(0, past + 1)])}"/>`);
  const marks = windowsOf(day).map(b => ({ ...b, z: Math.min(n - 1, b.a + b.n - 1) }));
  for (const b of marks) out.push(`<path class="l${b.c}" d="${b.z > b.a ? smooth(P.slice(b.a, b.z + 1)) : `M${f(P[b.a][0])} ${f(P[b.a][1])}h.1`}"/>`);
  const tags = marks.filter(b => b.text).map(b => ({ c: b.c, t: b.text, half: b.text.length * 3.75 + 3, x: (X(b.a) + X(b.z)) / 2, y: Math.max(...P.slice(b.a, b.z + 1).map(q => q[1])) + 25 })).sort((p, q) => p.x - q.x);
  for (const t of tags) { t.x = clamp(t.x, t.half + 12, W - t.half - 12); for (let k = 0; k < n; k++) if (Math.abs(P[k][0] - t.x) < t.half + 6) t.y = Math.max(t.y, P[k][1] + 24); t.y = Math.min(t.y, 126); }
  if (tags.length === 2 && tags[0].x + tags[0].half + 10 > tags[1].x - tags[1].half) {   // no room side by side: slide them apart as far as the screen allows
    const [p, q] = tags, over = p.x + p.half + 10 - (q.x - q.half); p.x = Math.max(p.half + 12, p.x - over / 2); q.x = Math.min(W - q.half - 12, Math.max(q.x, p.x + p.half + q.half + 10)); p.x = Math.min(p.x, q.x - q.half - p.half - 10);
  }
  if (day.win && day.win.flat && !day.win.out) tags.push({ c: '', t: 'Much the same all day', x: W / 2, y: 126 });
  for (const t of tags) out.push(`<text class="${t.c}" x="${f(t.x)}" y="${f(t.y)}">${t.t}</text>`);
  const nk = nowH >= L[0].hour && nowH <= L[n - 1].hour + 1 ? Math.min(n - 1, nowH - L[0].hour) : -1, nx = nk < 0 ? -99 : X(nk), ny = nk < 0 ? 0 : P[Math.floor(nk)][1] + (P[Math.min(n - 1, Math.ceil(nk))][1] - P[Math.floor(nk)][1]) * (nk % 1);
  if (nk >= 0) out.push(`<path class="tick" d="M${f(nx)} ${f(ny - 13)}V${f(ny + 13)}"/><text class="now" x="${f(clamp(nx, 24, W - 24))}" y="150">Now</text>`);
  L.forEach((h, k) => { const x = X(k); if (h.hour % 3 === 0 && (nk < 0 || Math.abs(x - clamp(nx, 24, W - 24)) > 44)) out.push(`<text x="${f(clamp(x, 26, W - 26))}" y="150">${clock(h.hour)}</text>`); });
  if (i >= 0) out.push(`<circle class="knob" cx="${f(P[i][0])}" cy="${f(P[i][1])}" r="14"/>`);
  $('line').innerHTML = `<svg width="${W}" height="${LINE.h}" viewBox="0 0 ${W} ${LINE.h}" aria-hidden="true">${out.join('')}</svg>`; drawn = R;
  const h = L[i], el = $('line'), w = day.win; if (!h) return;
  el.setAttribute('aria-valuemin', L[0].hour); el.setAttribute('aria-valuemax', L[n - 1].hour); el.setAttribute('aria-valuenow', h.hour);
  el.setAttribute('aria-valuetext', `${clock(h.hour)}, score ${h.rating.toFixed(1)} out of 10, waves ${metres(h.face)}${isT && h.hour === state.now.hour ? ', now' : ''}${w && !w.flat && !w.out ? w.best.hs.includes(h) ? ', in the best window' : w.worst.hs.includes(h) ? ', in the worst window' : '' : ''}`);
}
/* a new day, beach or level: the water rolls from the old shape to the new one */
function rollLine() {
  const to = today().light.map(h => h.rating), from = drawn; cancelAnimationFrame(tween);
  if (!from || from.length !== to.length || still.matches || document.hidden) { dayLine(); return; }
  const t0 = performance.now(), step = t => { const k = clamp((t - t0) / 340, 0, 1), e = 1 - (1 - k) ** 3; dayLine(to.map((v, i) => from[i] + (v - from[i]) * e)); if (k < 1) tween = requestAnimationFrame(step); }; dayLine(from); tween = requestAnimationFrame(step);
}
function tideChart() {
  const day = today(), A = day.all.filter(h => num(h.tide)); if (A.length < 20) { $('tide').innerHTML = '<p class="soft">No tide numbers for this day.</p>'; return; }
  const W = Math.max(260, Math.round($('tide').clientWidth || Math.min(innerWidth, 640) - 40)), top = 46, bh = 54, v = A.map(h => h.tide), lo = Math.min(...v), hi = Math.max(...v);
  const X = t => t / 23 * W, Y = q => top + bh - (q - lo) / (hi - lo || 1) * bh, d = smooth(A.map(h => [X(h.hour), Y(h.tide)]));
  const at = t => { const i = clamp(Math.floor(t), 0, A.length - 2); return Y(A[i].tide + (A[i + 1].tide - A[i].tide) * (t - i)); };
  const marks = day.tides.map(t => { const x = X(t.t), y = at(t.t), tx = clamp(x, 36, W - 36); return `<circle class="tdot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6"/><text class="tl2" x="${tx.toFixed(1)}" y="${t.high ? 13 : top + bh + 24}">${t.high ? 'High' : 'Low'}</text><text class="tl" x="${tx.toFixed(1)}" y="${t.high ? 31 : top + bh + 42}">${clockMin(t.t)}</text>`; });
  $('tide').innerHTML = `<svg width="${W}" height="${top + bh + 50}" viewBox="0 0 ${W} ${top + bh + 50}" role="img" aria-label="${day.tides.map(t => (t.high ? 'High' : 'Low') + ' tide around ' + clockMin(t.t)).join(', ')}"><path class="twater" d="${d}V${top + bh + 8}H0Z"/><path class="tline" d="${d}"/>${marks.join('')}</svg>`;
}

/* ---------- screens ---------- */
const pill = r => `<b class="pill p${r === null ? 0 : tier(r)}">${r === null ? '–' : r.toFixed(1)}</b>`;
const onDay = L => L === 'Today' ? 'today' : L === 'Tomorrow' ? 'tomorrow' : 'on ' + L;
/* one line that says what to do */
function advice(day) {
  const w = day.win, isT = day.date === state.now.date;
  if (!w) return 'Too close to dark. Tap tomorrow to plan ahead.';
  if (w.out) return isT ? 'Stay out for the rest of today.' : 'Give this day a miss.';
  const on = isT && state.now.hour >= w.best.from && state.now.hour < w.best.to;
  if (w.best.rating < 4) return w.flat ? 'Not worth getting wet for.' : `Not much good. Least bad ${on ? 'right now' : 'from ' + span(w.best)}.`;
  if (w.flat) return isT ? 'Much the same for the rest of the day.' : 'Much the same all day.';
  return on ? `Best right now, until ${clock(w.best.to)}.` : `Best from ${span(w.best)}.`;
}
let shown = '';
function render() {
  nameTop();
  if (!inData(state.beach)) return;
  if (!build()) { state.built = null; noForecast(); return; }
  screen(true);
  const { spot, days } = cur(), day = today();
  if (!day.light.some(h => h.hour === state.hour)) state.hour = defaultHour(day);
  for (const b of document.querySelectorAll('[data-rider]')) b.setAttribute('aria-pressed', b.dataset.rider === state.rider);
  const rack = $('days'), same = rack.children.length === days.length && days.every((d, i) => rack.children[i].dataset.date === d.date);
  if (!same) rack.innerHTML = days.map(d => `<button data-date="${d.date}"><span></span><b></b></button>`).join('');
  days.forEach((d, i) => { const el = rack.children[i], v = d.win ? d.win.best.rating : null; el.className = 't' + (v === null ? 0 : tier(v)); el.setAttribute('aria-pressed', d.date === day.date); el.firstChild.textContent = d.date === state.now.date ? 'Today' : dayOf(d.date).name.slice(0, 3); el.lastChild.textContent = v === null ? '–' : v.toFixed(1); });
  $('tip').textContent = advice(day);
  showWarning();
  const hot = tropics(spot, dayOf(day.date).m); $('tropic').hidden = !hot.length;
  $('tropicTitle').textContent = hot.map(t => t.title).join(' and ').replace(' and Stinger', ' and stinger') + ': read before you get in';
  $('tropicBody').innerHTML = hot.map(t => `<p><b>${t.title}.</b> ${esc(t.text)} <a href="${t.link}" target="_blank" rel="noopener">Read more</a></p>`).join('');
  const closest = near(spot, 40, 12).filter(s => s.patrol).slice(0, 2).map(s => s.name);
  $('patrol').textContent = !spot.url ? 'Swim between the flags if there are any. Check who is on duty before you go.' : spot.patrol ? 'Lifeguards are on here in the summer holidays, usually 9 am to 5 pm.' : `Nobody patrols ${spot.name} itself.${closest.length ? ` ${closest.join(' and ')} ${closest.length > 1 ? 'are' : 'is'} the closest with lifeguards, in the summer holidays.` : ''}`;
  $('safeGo').href = spot.url || 'https://beachsafe.org.au/';
  $('fixTitle').textContent = 'Know ' + spot.name + '?';
  $('faceBox').hidden = !spot.picked; $('faceText').textContent = `This beach was worked out from a map. It looks out to the ${compass(spot.face)}.`;
  const away = nowIn(spot.tz).hour !== new Date().getHours();
  $('updated').textContent = 'Forecast loaded ' + new Date(state.data.at).toLocaleString('en-AU', { timeZone: spot.tz, weekday: 'short', hour: 'numeric', minute: '2-digit' }) + (away ? `, ${spot.city} time` : '');
  $('clockNote').hidden = !away; $('clockNote').textContent = `Every time here is ${spot.city} time.`;
  $('stale').hidden = !state.saved;
  const view = [spot.id, day.date, state.rider].join(), fresh = view !== shown; shown = view;
  tuneBox(); owed = true; renderHour(true, fresh);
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
  const { spot } = cur(), go = $('bomGo'); go.href = `https://www.bom.gov.au/${spot.st.toLowerCase()}/warnings/index.shtml`; go.textContent = `BOM warnings for ${spot.st}`;
  const q = warning(today()); $('warn').hidden = !q; $('warn').classList.toggle('soft', !!q && !!q.soft); if (q) { $('warnTitle').textContent = q.title; $('warnBody').innerHTML = q.body; } }
async function loadWarnings() {
  const st = spotNow().st; if (state.warnedFor !== st) { state.warnings = []; state.warnedFor = st; state.warned = state.warnFail = false; }
  const had = state.warnings.some(w => w.surf);
  try {
    const j = await getJSON('/api/warnings?st=' + st, { tries: 2 }); if (state.warnedFor !== st) return; state.warnFail = false; state.warnOff = !!j.off;
    state.warnings = (Array.isArray(j.warnings) ? j.warnings : []).filter(w => typeof w.title === 'string' && /^https:\/\/([a-z]+\.)?bom\.gov\.au\//.test(w.url));
  } catch (e) { if (state.warnedFor !== st) return; state.warnFail = !state.warnings.length; }
  if (state.built) had || state.warnings.some(w => w.surf) ? render() : showWarning();   // a surf warning pulls the score down
  state.warned = true; sayHello();
}

/* What's on screen changes at once. The other tabs catch up a blink later, so a slide or a tap never waits for them. */
let waiting = 0, owed = false;
const later = ms => { clearTimeout(waiting); waiting = setTimeout(catchUp, ms); };
function catchUp() {
  if (!waiting) return; clearTimeout(waiting); waiting = 0; if (!state.built) return;
  const day = today(), h = day.light.find(q => q.hour === state.hour); if (!h) return;
  if (owed) { owed = false; alertBox(); crewBox(); beaches(day.date); tideChart(); sightings(); }
  restOfHour(h, day);
}
function renderHour(soon, fresh) {
  const { spot } = cur(), day = today(), h = day.light.find(q => q.hour === state.hour), o = dayOf(day.date), isT = day.date === state.now.date, isNow = isT && h.hour === state.now.hour, b = breaking(h);
  showSea({ key: spot.id + day.date, mood: mood(h, day), face: Math.max(.12, h.face), period: h.period, wind: h.wind, off: h.off, code: h.code, hol: b.hol, day: clamp((h.hour + .5 - day.rise) / (day.set - day.rise), 0, 1), rain: h.rain, west: spot.face > 180 });
  $('at').textContent = isNow ? 'Right now' : `${isT ? 'Today' : o.name}, ${clock(h.hour)}`;
  $('rate').textContent = h.rating.toFixed(1); $('rword').textContent = h.danger || word(h.rating); $('hero').className = 'hero t' + tier(h.rating) + (h.danger || h.rating < 2 ? ' bad' : '');
  $('size').textContent = h.face >= 9.95 ? Math.round(h.face) + ' m' : metres(h.face); $('sword').textContent = sizeWord(h.face).toLowerCase();
  const next = day.tides.find(t => t.t > h.hour + (isNow ? state.now.min / 60 : 0)), i = day.all.findIndex(q => q.hour === h.hour), up = next ? next.high : (day.all[i + 1] || h).tide > (day.all[i + 1] ? h : day.all[i - 1]).tide;
  const n = (v, f = Math.round) => num(v) ? f(v) : '–', stat = (k, v, note) => `<div><dt>${k}</dt><dd>${v}</dd><small>${note}</small></div>`, wet = h.rain >= .2;
  $('stats').innerHTML =
    stat('Wind', `${n(h.wind)}<i>km/h</i>`, windWord(h.kind)) + stat('Power', `${n(h.period)}<i>sec</i>`, h.period < 7 ? 'Weak' : h.period < 10 ? 'Medium' : 'Strong') +
    stat('Tide', num(h.tide) ? (up ? 'Rising' : 'Falling') : '–', next ? `${next.high ? 'High' : 'Low'} ${clockMin(next.t)}` : 'Turns overnight') + stat('Water', `${n(h.sst)}°`, num(h.sst) ? suit(h.sst) : 'No reading') +
    stat('Gusts', `${n(h.gust)}<i>km/h</i>`, h.gust >= 45 ? 'Strong' : h.gust >= 28 ? 'Gusty' : 'Light') + stat('Out at sea', `${n(h.sea, v => v.toFixed(1))}<i>m</i>`, h.sea >= 2.5 ? 'Big' : h.sea >= 1.5 ? 'Bumpy' : 'Calm') +
    stat('Air', `${n(h.air)}°`, wet ? 'Rain' : h.code >= 95 ? 'Storm risk' : h.code >= 3 ? 'Cloudy' : 'Clear') + stat('UV', n(h.uv), num(h.uv) ? uvWord(Math.round(h.uv)) : 'No reading');
  if (fresh) rollLine(); else { cancelAnimationFrame(tween); dayLine(); }
  later(soon ? 140 : 0); if (!soon || !onSurf()) catchUp();
}
/* who the waves suit, from size and how hard they break */
const suits = (b, h) => h.danger ? '' : h.face < .3 ? 'Good for a swim, not a surf.' : ['dump', 'shore', 'barrel'].includes(b.kind) ? (h.face < 1 ? 'For people who know how to handle a dumper. Beginners, find a softer bank.' : 'Best left to experienced surfers.') : h.face <= 1.1 && h.windScore > .4 ? 'Good for learners and a fun one for everyone else.' : h.face <= 1.7 ? 'Better once you can already catch green waves.' : 'For confident surfers only.';
function whyParts(h) {
  const p = h.parts; $('whyTitle').textContent = `Why ${h.rating.toFixed(1)}?`;
  const small = SIZE[state.rider].find(q => q[1] >= 1)[0], size = p.size > .92 ? 'just right' : h.face < small ? 'a bit small' : 'a lot for your level', note = p.size < .3 ? (h.face < small ? 'too small' : 'too big') : size;
  const row = (k, v, t) => `<p class="part t${v >= .85 ? 5 : v >= .7 ? 4 : v >= .5 ? 3 : v >= .3 ? 2 : 1}"><span>${k}</span><i style="--w:${Math.round(clamp(v, .03, 1) * 100)}%"></i><span>${t}</span></p>`;
  $('parts').innerHTML = row('Size', p.size, `${metres(h.face)}, ${note}`) + row('Power', p.power, `${Math.round(h.period)} sec, ${h.period < 7 ? 'weak' : h.period < 10 ? 'medium' : 'strong'}`) + row('Wind', p.wind, p.wind > .9 ? 'clean' : h.gust >= 45 ? 'far too gusty' : p.wind > .7 ? 'a bit bumpy' : p.wind > .4 ? 'choppy' : 'blown out') + row('Tide', p.tide, !num(h.tidePos) ? 'no reading' : h.tidePos > .75 ? 'high' : h.tidePos < .25 ? 'low' : 'mid') + (h.danger ? `<p class="soft">${h.danger} holds the score down on its own.</p>` : '');
}
const COUNT = ['', '', 'Two', 'Three', 'Four'];
function howSure(h, day) {
  const { spot } = cur(), w = day.win, hs = w && w.best.hs.includes(h) ? w.best.hs : [h], a = agree(state.data, spot, day.date, hs), ahead = cur().days.indexOf(day); $('sureBox').hidden = !a; if (!a) return;
  const range = metres(a.lo) === metres(a.hi) ? `all say ${metres(a.lo)}` : `say ${a.lo.toFixed(1)} to ${metres(a.hi)}`, sure = Math.min(a.sure, ahead >= 5 ? 1 : 2);
  $('sure').innerHTML = `<b>${['A big guess.', 'Fairly sure.', 'Pretty sure.'][sure]}</b> ${COUNT[a.n]} weather services ${range} out at sea.${sure < 2 && ahead > 1 ? ' Check again closer to the day.' : ''}`;
}
function restOfHour(h, day) {
  const { spot } = cur(), o = dayOf(day.date), isNow = day.date === state.now.date && h.hour === state.now.hour, at = isNow ? 'right now' : `${onDay(dayLabel(day.date)).replace(/^on /, '')}, ${clock(h.hour)}`, b = breaking(h);
  const far = ['chop', 'storm', 'flat', 'big', 'shore'].includes(b.kind) ? '' : ` Breaking ${b.where}.`, who = suits(b, h);
  $('wave').innerHTML = `<h2>${b.name}</h2><img class="pro" src="wave-${b.kind}.webp" alt="${b.name} breaking" width="900" height="472"><p>${b.does}${far}${b.care ? ` <b>${b.care}</b>` : ''}${who ? ' ' + who : ''}</p><p class="aka">Also called ${b.aka.replace(/, ([^,]*)$/, ' or $1')}</p>`;
  whyParts(h); howSure(h, day); hourRows();
  const s = shark(spot, h, day, o.m), q = whale(spot, h, o.m);
  $('sharkTitle').textContent = `Shark chance, ${at}`; $('sharkLabel').textContent = s.label; $('sharkMeter').className = 'meter t' + ['', 5, 4, 3, 2, 1][s.n];
  $('sharkMeter').innerHTML = [1, 2, 3, 4, 5].map(k => `<i class="${k <= s.n ? 'on' : ''}"></i>`).join(''); $('sharkMeter').setAttribute('aria-label', `${s.n} out of 5`);
  $('sharkWhy').innerHTML = s.reasons.map(r => `<li>${esc(r)}</li>`).join('');
  $('whaleTitle').textContent = `Whale chance in ${MONTHS[o.m]}`; $('whaleLabel').textContent = q.label;
  $('whaleWhy').innerHTML = [q.season, q.look].map(r => `<li>${esc(r)}</li>`).join('');
  $('lookouts').hidden = !q.lookouts; $('lookouts').textContent = `Good lookouts: ${q.lookouts}.`;
  const [st, su] = sharkInfo(spot); $('sharkGo').textContent = st; $('sharkGo').href = su;
  $('whaleBars').innerHTML = q.year.map((v, k) => `<span class="${k === o.m ? 'on' : ''}"><i style="height:${6 + v * 15}px"></i>${MONTHS[k][0]}</span>`).join('');
}
/* what people have really seen nearby, from iNaturalist */
const seen = {};
async function sightings() {
  const s = spotNow(), key = [s.lat.toFixed(1), s.lon.toFixed(1)].join(); if (location.hash !== '#wild' && !(key in seen)) return;
  if (!(key in seen)) { seen[key] = null; try { seen[key] = await getJSON('/api/sightings?at=' + key, { ms: 12000 }); } catch (e) { delete seen[key]; } if (!spotNow() || [spotNow().lat.toFixed(1), spotNow().lon.toFixed(1)].join() !== key) return; }
  const j = seen[key], when = d => new Date(d + 'T12:00').toLocaleDateString('en-AU', { day: 'numeric', month: 'long' });
  for (const [id, k, none] of [['sharkSeen', 'sharks', 'No big sharks'], ['whaleSeen', 'whales', 'No whales or dolphins']]) {
    const q = j && j[k], el = $(id); el.hidden = !q; if (!q) continue;
    el.innerHTML = !q.last ? `${none} logged on iNaturalist within ${q.within} km in the last three months. Most are never logged.` : `<b>Last one logged:</b> ${esc(q.last.name)}, ${when(q.last.date)}${q.last.km !== null ? `, about ${Math.max(1, q.last.km)} km from here` : ''}. ${q.n > 1 ? `${q.n} in the last three months within ${q.within} km. ` : ''}<a href="${esc(q.last.url)}" target="_blank" rel="noopener">See it on iNaturalist</a>`;
  }
}
let showOld = false, sortBy = 'time';
/* each day's biggest stretch of waves still to come, biggest day first */
function bigSpells() {
  return cur().days.map(d => {
    const L = d.light.filter(h => d.date !== state.now.date || h.hour >= state.now.hour); if (!L.length) return null;
    const top = L.reduce((a, h) => h.face > a.face ? h : a), k = L.indexOf(top), same = h => h.face >= top.face * .94; let a = k, z = k;
    while (a > 0 && same(L[a - 1])) a--; while (z < L.length - 1 && same(L[z + 1])) z++;
    return { date: d.date, top, all: a === 0 && z === L.length - 1 && L.length > 5, from: L[a].hour, to: L[z].hour + 1 };
  }).filter(Boolean).sort((p, q) => q.top.face.toFixed(1) - p.top.face.toFixed(1) || (p.date < q.date ? -1 : 1));
}
function sizeRows() {
  const S = bigSpells(), max = Math.max(.6, ...S.map(s => s.top.face)), when = s => s.all ? s.date === state.now.date ? 'Rest of the day' : 'All day' : shortSpan(s), tied = S.filter(s => metres(s.top.face) === metres(S[0].top.face)).map(s => dayLabel(s.date)), names = tied.map((n, i) => i && n === 'Tomorrow' ? 'tomorrow' : n);
  $('hoursTitle').textContent = 'Biggest waves first';
  $('bigLead').textContent = !S.length ? 'Nothing left to show yet.' : tied.length > 3 ? `Up to ${metres(S[0].top.face).replace(' ', '\u00a0')}, and much the same on ${tied.length} days.` : `${names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names.at(-1) + ' are' : names[0] + ' is'} the biggest, at ${metres(S[0].top.face).replace(' ', '\u00a0')}.`;
  $('bigs').innerHTML = S.map(s => `<li><button data-peak="${s.date}" data-hour="${s.top.hour}"><span class="d"><b>${dayLabel(s.date)}</b><span>${when(s)}</span></span><span class="s"><span><b>${metres(s.top.face)}</b> ${sizeWord(s.top.face).toLowerCase()}</span><i style="width:${Math.max(3, s.top.face / max * 100).toFixed(1)}%"></i></span>${pill(s.top.rating)}</button></li>`).join('');
  $('bigNote').textContent = `Bigger isn’t always better. The coloured score is how good it is for a ${state.rider === 'beginner' ? 'beginner' : 'confident surfer'}. Tap a day to see its waves.`;
}
function hourRows() {
  for (const b of document.querySelectorAll('[data-sort]')) b.setAttribute('aria-pressed', b.dataset.sort === sortBy);
  $('bySize').hidden = sortBy !== 'size'; $('byTime').hidden = sortBy === 'size'; if (sortBy === 'size') { sizeRows(); return; }
  const day = today(), isT = day.date === state.now.date, marks = windowsOf(day), rows = day.light.filter(h => !isT || showOld || h.hour >= state.now.hour || h.hour === state.hour), zone = k => marks.find(b => k >= b.a && k < b.a + b.n);
  $('hoursTitle').textContent = dayLabel(day.date) + ', hour by hour';
  $('earlier').hidden = !isT || rows.length === day.light.length && !showOld; $('earlier').textContent = showOld ? 'Hide earlier hours' : 'Show earlier hours';
  $('hourList').innerHTML = rows.map(h => {
    const k = day.light.indexOf(h), on = h.hour === state.hour, now = isT && h.hour === state.now.hour, z = zone(k), start = z && !rows.slice(0, rows.indexOf(h)).some(q => zone(day.light.indexOf(q)) === z), b = on ? breaking(h) : null;
    const tag = now ? '<span class="tag now">Now</span>' : start ? `<span class="tag ${z.c}">${{ best: day.win.best.rating < 4 ? 'Least bad' : 'Best', poor: day.win.out ? 'Not safe' : 'Worst', weak: 'Weakest' }[z.c]}</span>` : '';
    return `<div class="${on ? 'sel' : ''}${isT && h.hour < state.now.hour ? ' old' : ''}"><button class="hrow" data-row="${h.hour}" aria-expanded="${on}"><span>${tag}${clock(h.hour)}</span>${pill(h.rating)}<span>${metres(h.face)}</span><span class="v">${arrow(h)}${Math.round(h.wind)}</span><span>${num(h.air) ? Math.round(h.air) + '°' : '–'}</span></button>${on ? `<div class="xtra"><span>Water<b>${num(h.sst) ? Math.round(h.sst) + '°' : '–'}</b></span><span>Gusts<b>${Math.round(h.gust)} km/h</b></span><span>Power<b>${Math.round(h.period)} sec</b></span><span>UV<b>${num(h.uv) ? Math.round(h.uv) : '–'}</b></span><span class="all">Waves<b>${b.name}${['chop', 'storm', 'flat', 'big'].includes(b.kind) ? '' : ', ' + b.where}</b></span></div>` : ''}</div>`;
  }).join('');
}
let mapFor = '';
function beaches(date) {
  const rows = state.built.map(b => ({ b, d: b.days.find(x => x.date === date) })).filter(r => r.d && r.d.win).sort((p, q) => q.d.win.best.rating - p.d.win.best.rating), when = onDay(dayLabel(date)), top = rows[0], bw = top && top.d.win;
  $('coastTitle').textContent = 'Best beach ' + when;
  $('lead').textContent = !top ? 'Too close to dark. Pick another day below.' : bw.out || bw.best.rating < 2 ? 'Nowhere is worth it. Pick another day below.' : `${top.b.spot.name}, ${shortSpan(bw.best)}. ${shortWhy(bw.best)}.`;
  $('coast').innerHTML = rows.map(({ b, d }) => { const q = d.win, face = q.best.hs.reduce((s, h) => s + h.face, 0) / q.best.hs.length; return `<li><button data-beach="${b.spot.id}" aria-current="${b.spot.id === state.beach}">${pill(q.best.rating)}<span><b>${esc(b.spot.name)}</b><span>${b.spot.learn ? 'Good for learners' : esc([b.spot.place !== b.spot.name && b.spot.place, b.spot.st !== cur().spot.st ? b.spot.st : ''].filter(Boolean).join(', '))}</span></span><span class="x"><b>${metres(face)}</b><span>${q.out ? 'Stay out' : shortSpan(q.best)}</span></span></button></li>`; }).join('');
  let best = null, big = null;
  for (const b of state.built) for (const d of b.days) if (d.win) { if (!best || d.win.best.rating > best.v) best = { v: d.win.best.rating, b, d }; if (!big || d.win.big.face > big.v) big = { v: d.win.big.face, b, d }; }
  const go = (o, t, v, s) => `<button data-beach="${o.b.spot.id}" data-date="${o.d.date}"><span>${t}</span><strong>${esc(o.b.spot.name)}, ${s}</strong>${v}</button>`;
  $('week').innerHTML = best ? go(best, 'Best session', pill(best.v), `${dayLabel(best.d.date)} ${shortSpan(best.d.win.best)}`) + go(big, 'Biggest waves', `<b>${metres(big.v)}</b>`, `${dayLabel(big.d.date)} ${clock(big.d.win.big.hour)}`) : '';
  mapFor = ''; mapNow();
}
/* the map is only drawn when you are looking at it */
function mapNow() {
  if (location.hash !== '#beaches' || !state.built) return; const key = [state.date, state.beach, state.rider, innerWidth, state.data.at].join(); if (key === mapFor) return; mapFor = key;
  drawMap(state.built.map(b => ({ spot: b.spot, d: b.days.find(x => x.date === state.date) })).filter(r => r.d && r.d.win).map(r => ({ spot: r.spot, rating: r.d.win.best.rating })), state.beach);
}
function setHour(h, soon) { if (h === state.hour) return; state.hour = h; renderHour(soon); }

/* ---------- tabs ---------- */
const TABS = ['surf', 'hours', 'beaches', 'wild', 'more'];
function tab() {
  const t = TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'surf';
  for (const s of document.querySelectorAll('[data-tab]')) s.hidden = s.dataset.tab !== t;
  for (const a of $('tabs').children) a.getAttribute('href') === '#' + t ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  document.body.classList.toggle('dry', t !== 'surf'); document.body.classList.toggle('nodays', t === 'more'); $('days').hidden = t === 'more';
  catchUp(); window.scrollTo(0, 0); if (state.built) { if (t === 'surf') dayLine(); if (t === 'hours') tideChart(); if (t === 'beaches') mapNow(); if (t === 'wild') sightings(); } roll();
}

/* ---------- your own wave size fix, kept on this phone ---------- */
function tuneBox() {
  const { spot } = cur(), v = state.tune[spot.id] || 1, pc = Math.round((v - 1) * 100), show = state.date === state.now.date;
  $('tuneAsk').hidden = !show;
  $('tuneText').textContent = pc ? `${spot.name} waves are set ${Math.abs(pc)}% ${pc < 0 ? 'smaller' : 'bigger'} on this phone.` : '';
  $('tuneReset').hidden = !pc; $('tuneText').hidden = !pc;
  for (const b of document.querySelectorAll('[data-tide]')) b.setAttribute('aria-pressed', b.dataset.tide === (state.tide[spot.id] || ''));
}
function setTune(by) {
  const id = state.beach, v = by ? clamp(Math.round((state.tune[id] || 1) * 100 + by) / 100, .6, 1.6) : 1;
  if (v === 1) delete state.tune[id]; else state.tune[id] = v;
  store.set('tune', state.tune); render();
  if (state.alerts && state.alerts.beach === id) saveAlerts(true).catch(() => { });
}

function setTide(v) {
  const id = state.beach; if (v && Object.hasOwn(TIDES, v)) state.tide[id] = v; else delete state.tide[id];
  store.set('tide', state.tide); render(); say(v ? `Scores for ${cur().spot.name} now lean towards ${v} tide.` : 'Back to the usual tide rule.');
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
const MIN = { 4: 'Rideable or better', 6: 'Fun or better', 8: '8 or better' };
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
  const spot = lookup(next.beach); await post({ op: 'on', ...next, ...(spot && spot.picked ? { spot } : {}), tune: state.tune[next.beach] || 1, tide: state.tide[next.beach], sub: sub.toJSON() });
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
const behind = on => { document.body.classList.toggle('greet', on); for (const e of [$('top'), $('app'), $('dock'), $('msg')]) e.inert = on; if (on) roll(); };
function askName(why) {   // 'first', 'add' or 'edit'
  asking = why; clearTimeout(hiT); $('hi').hidden = true; $('nameForm').hidden = false; $('hello').className = 'hello'; $('hello').hidden = false; behind(true);
  $('ask').textContent = why === 'add' ? 'What’s your mate’s name?' : why === 'edit' ? 'What should I call you?' : 'What’s your name?';
  $('name').value = why === 'edit' && me() ? me().name : ''; $('nameSkip').textContent = why === 'first' ? 'Skip' : 'Cancel'; $('nameGo').textContent = why === 'edit' ? 'Save' : 'Let’s go';
  if (why !== 'first') $('name').focus();
}
function closeHello() {
  clearTimeout(hiT); if ($('hello').hidden) return; $('hello').classList.add('bye'); behind(false);
  setTimeout(() => { if ($('hello').classList.contains('bye')) { $('hello').hidden = true; roll(); } }, still.matches ? 0 : 420);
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
  const official = state.warnings.some(q => q.surf && affects(q, cur().spot)), mode = croc && w && !w.out ? 'croc' : !w ? 'later' : official ? 'warn' : w.out || live.some(h => h.danger && h.danger !== 'Too big for beginners' && h.danger !== 'Too windy for beginners') && w.best.rating < 6 ? 'danger' : w.best.rating >= 8.5 ? 'great' : w.best.rating >= 6 ? 'good' : w.best.rating >= 4 ? 'okay' : 'poor';
  const g = greet({ name, st: cur().spot.st, hour: state.now.hour, first: hello.first, beach: cur().spot.name, span: !w ? '' : state.now.hour >= w.best.from && state.now.hour < w.best.to ? `now until ${clock(w.best.to)}` : span(w.best), rating: w ? w.best.rating.toFixed(1) : '', state: mode, next: next && { day: dayLabel(next.date), rating: next.win.best.rating.toFixed(1) }, last: store.get('said') || [] });
  store.set('said', g.used); $('hi1').textContent = g.hi; $('hi2').textContent = g.line;
  clearTimeout(hiT); hiT = setTimeout(closeHello, hello.first ? 5200 : 2600 + g.line.length * 22);
}
function crewBox() {
  const p = me();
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
const screen = on => { for (const id of ['app', 'dock']) $(id).hidden = !on; $('msg').hidden = on; };
const calm = () => showSea({ ...lastSea, mood: 'cloud', face: .25, period: 6, wind: 3, code: 3, rain: 0, day: .5 });
function noForecast() {
  if (!asking) closeHello(); screen(false); $('retry').hidden = true; $('elsewhere').hidden = false; calm();
  $('msgText').textContent = `There’s no wave forecast for ${spotNow().name}. It’s probably too sheltered from the ocean.`;
}
function fail() {
  if (!asking) closeHello();
  if (inData(state.beach)) { state.saved = true; render(); return; }
  nameTop(); screen(false); calm(); $('elsewhere').hidden = !spotNow();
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

/* ---------- moving to another phone: everything travels in the link itself, after the #, so it never reaches a server ---------- */
const pack = o => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unpack = s => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
async function moveOut() {
  const url = `${location.origin}/#bring=${pack({ people: crew.list.map(p => ({ name: p.name, beach: p.beach, rider: p.rider })), mine: mine.filter(s => s.picked), tune: state.tune, tide: state.tide })}`;
  try { if (navigator.share) await navigator.share({ title: 'My SurfNod set-up', url }); else { await navigator.clipboard.writeText(url); say('Link copied. Open it on the other phone.'); } } catch (e) { if (e.name !== 'AbortError') say('That didn’t work. Try again in Chrome or Safari.'); }
}
let incoming = null;
function offerBring() {
  const m = /^#bring=([\w-]{8,6000})$/.exec(location.hash); if (!m) return; history.replaceState(null, '', location.pathname);
  try {
    const j = unpack(m[1]), spots = (Array.isArray(j.mine) ? j.mine : []).slice(0, 12).map(cleanSpot).filter(Boolean), ok = id => known(id) || spots.some(s => s.id === id), only = (o, f) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, v]) => ok(k) && f(v)));
    const people = (Array.isArray(j.people) ? j.people : []).slice(0, 8).map(p => ({ name: cleanName(p && p.name), beach: p && ok(p.beach) ? p.beach : null, rider: p && Object.hasOwn(SIZE, p.rider || '') ? p.rider : 'beginner' })).filter(p => p.name || p.beach); if (!people.length) return;
    incoming = { people, spots, tune: only(j.tune, v => num(v) && v >= .6 && v <= 1.6), tide: only(j.tide, v => Object.hasOwn(TIDES, v)) };
    $('bringText').textContent = `${people.map(p => p.name || 'No name').join(', ').replace(/, ([^,]*)$/, ' and $1')}, with ${people.length > 1 ? 'their' : 'your'} beaches and levels. This replaces what’s on this phone.`; $('bring').showModal();
  } catch (e) { console.warn(e); say('That set-up link is broken. Make a new one on the other phone.'); }
}
function bringIn() {
  store.set('mine', incoming.spots); store.set('people', { on: 0, list: incoming.people }); store.set('tune', incoming.tune); store.set('tide', incoming.tide); store.set('beach', incoming.people[0].beach); location.replace(location.pathname);
}

function start() {
  setupFind(); for (const id of ['beachBtn', 'moreBeaches', 'elsewhere']) $(id).addEventListener('click', changeBeach); $('faceFix').addEventListener('click', refix);
  document.addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.hidden = true; }, true);   // a picture that can't load without signal just steps aside
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.rider) { state.rider = b.dataset.rider; keepChoices(); render(); return; }
    if (b.dataset.beach) { choose(lookup(b.dataset.beach) || state.data.spots.find(q => q.id === b.dataset.beach), { date: b.dataset.date }); if (location.hash && location.hash !== '#surf') location.hash = 'surf'; else window.scrollTo(0, 0); return; }
    if (b.dataset.sort) { sortBy = b.dataset.sort; hourRows(); return; }
    if (b.dataset.peak) { state.date = b.dataset.peak; state.hour = +b.dataset.hour; render(); location.hash = 'surf'; window.scrollTo(0, 0); return; }   // go and look at the biggest hour
    if (b.dataset.date) { sortBy = 'time'; state.date = b.dataset.date; state.hour = null; render(); const c = $('days').querySelector('[aria-pressed=true]'); if (c) c.focus({ preventScroll: true }); return; }
    if (b.dataset.who) { switchTo(+b.dataset.who); return; }
    if (b.id === 'earlier') { showOld = !showOld; hourRows(); return; }
    if (b.dataset.row) { const y = b.getBoundingClientRect().top; setHour(+b.dataset.row); const nb = document.querySelector(`[data-row="${b.dataset.row}"]`); window.scrollBy(0, nb.getBoundingClientRect().top - y); nb.focus({ preventScroll: true }); return; }
    if (b.dataset.hour) { setHour(+b.dataset.hour); window.scrollTo(0, 0); return; }
    if (b.id === 'tuneOk') { say('Good to know. Nothing changed.'); return; }
    if (b.id === 'tuneReset') { setTune(0); return; }
    if (b.dataset.tide !== undefined) { setTide(b.dataset.tide); return; }
    if (b.dataset.tune) { setTune(+b.dataset.tune); say(`Changed. Tap again if it’s still ${+b.dataset.tune < 0 ? 'smaller' : 'bigger'}.`); return; }
  });
  const el = $('line'); let drag = false;
  const pick = e => { const r = el.getBoundingClientRect(), L = today().light; setHour(L[clamp(Math.round((e.clientX - r.left - PAD) / (r.width - 2 * PAD) * (L.length - 1)), 0, L.length - 1)].hour, true); };
  el.addEventListener('pointerdown', e => { drag = true; pick(e); });
  el.addEventListener('pointermove', e => { if (drag) pick(e); });
  for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, () => { drag = false; });
  el.addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!d) return;
    e.preventDefault(); const L = today().light, i = L.findIndex(h => h.hour === state.hour); setHour(L[clamp(i + d, 0, L.length - 1)].hour, true);
  });
  if (state.alerts) $('min').value = state.alerts.min;
  $('min').addEventListener('change', alertBox); $('alertOn').addEventListener('click', alertsOn); $('alertOff').addEventListener('click', alertsOff);
  $('share').addEventListener('click', share);
  addEventListener('hashchange', tab); tab();
  $('refresh').addEventListener('click', () => load(true)); $('retry').addEventListener('click', () => load(true));
  let w = innerWidth; addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; nameTop(); if (state.built) { dayLine(); tideChart(); mapNow(); showSea(lastSea); } } });
  addEventListener('scroll', () => { const y = scrollY > $('hero').offsetHeight - 110; document.body.classList.toggle('down', scrollY > 24); if (y !== covered) { covered = y; roll(); } }, { passive: true });
  setInterval(() => {
    if (!state.built || document.hidden) return; const was = state.now, n = nowIn(cur().spot.tz); if (n.min === was.min && n.hour === was.hour) return;
    if (n.hour === was.hour && n.date === was.date) { state.now = n; dayLine(); return; }
    if (state.hour === was.hour && state.date === was.date) state.hour = null; render();
  }, 20e3);
  document.addEventListener('visibilitychange', () => { roll(); if (!document.hidden) load(false); });
  still.addEventListener('change', roll); wide.addEventListener('change', () => { showSea(lastSea); if (state.built) dayLine(); });
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && window.self === window.top) navigator.serviceWorker.register('./sw.js').catch(() => { });
  $('nameForm').addEventListener('submit', saveName); $('nameSkip').addEventListener('click', skipName); $('hi').addEventListener('click', closeHello);
  $('moveOut').addEventListener('click', moveOut); $('bringNo').addEventListener('click', () => $('bring').close()); $('bringGo').addEventListener('click', bringIn);
  $('addName').addEventListener('click', () => askName('add')); $('editName').addEventListener('click', () => askName('edit'));
  $('dropName').addEventListener('click', () => { const n = me().name || 'them'; crew.list.splice(crew.on, 1); crew.on = 0; saveCrew(); useChoices(); state.hour = null; if (inData(state.beach)) render(); else load(); crewBox(); say(`Removed ${n}.`); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('hello').hidden && !$('find').open) asking ? skipName() : closeHello(); });
  crewBox(); setupInstall({ store, say, onClose() { if (!me() && !asking) askName('first'); } });
  nameTop(); if (document.fonts) document.fonts.load('700 24px Anybody').then(nameTop).catch(() => { });   // measure again once the lettering is in
  if (link.has('install')) { history.replaceState(null, '', location.pathname + location.hash); if (!installed()) { guided = true; openGuide('samsung'); load(); return; } }   // sent over from Samsung Internet
  const shared = readId(link.get('beach')) && !lookup(link.get('beach'));
  if (shared) fromLink(link.get('beach'), label(link.get('n'), 'A mate’s beach')).then(q => { if (q) { state.guest = q; state.beach = q.id; state.hour = null; } }).catch(() => { }).then(begin); else begin();
}
function begin() {
  offerBring();
  if (!me()) askName('first'); else if (!state.beach) settle(true); else if (!link.get('date')) hello(false);
  load();
}
start();
