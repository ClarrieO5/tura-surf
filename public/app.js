import { SPOTS, WHALE, MONTHS, SIZE, clamp, num, word, sizeWord, compass, metres, clock, clockMin, span, esc, wetsuit, tier, sydneyNow, dayOf, why, shark, whale, getJSON, openMeteo, goodData, buildAll } from './model.js';

/* ---------- load and save ---------- */
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('turasurf.' + k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem('turasurf.' + k, JSON.stringify(v)); } catch (e) { } }
};
async function fetchAll() {
  try { const d = await getJSON('/api/forecast', { ms: 9000 }); if (goodData(d)) return d; } catch (e) { }   // the shared copy
  const d = await openMeteo({ tries: 3 });                                                                  // or straight from the source
  if (!goodData(d)) throw new Error('Forecast came back incomplete');
  return d;
}

/* ---------- state ---------- */
const $ = id => document.getElementById(id);
const link = new URLSearchParams(location.search);
const state = { data: null, warnings: [], tune: store.get('tune') || {}, alerts: store.get('alerts'), beach: link.get('beach') || store.get('beach') || 'tura', rider: store.get('rider') || 'beginner', date: link.get('date'), hour: null, built: null, saved: false, busy: false };
if (!SPOTS.some(s => s.id === state.beach)) state.beach = 'tura';
if (!SIZE[state.rider]) state.rider = 'beginner';

function build() {
  const now = sydneyNow();
  state.now = now;
  state.built = buildAll(state.data, state.rider, now, state.tune);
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
  if (d.win) return d.win.best.hs[Math.floor((d.win.best.hs.length - 1) / 2)].hour;
  return d.light[d.light.length - 1].hour;
}
const dayLabel = date => {
  const n = state.now.date; if (date === n) return 'Today';
  const t = new Date(Date.parse(n + 'T00:00Z') + 864e5).toISOString().slice(0, 10);
  return date === t ? 'Tomorrow' : dayOf(date).name;
};

/* ---------- drawing ---------- */
function scene(h, day) {
  const W = 400, base = 296, F = Math.max(.12, h.face), s = Math.min(70, 158 / Math.max(F, 1.7)), H = F * s, p = 1.7 * s;
  const low = h.hour < day.rise + 1 || h.hour + 1 > day.set - .5;
  const wet = h.rain >= .2, cloudy = h.code >= 3;
  const sky = low ? '#FFD79A' : wet ? '#B9CBD6' : cloudy ? '#CFE2EA' : '#A9DDF0';
  const seaBack = wet ? '#6E9DB0' : '#4FA9C6', f = clamp((h.hour - day.rise) / (day.set - day.rise), 0, 1);
  const x0 = clamp(330 - 1.4 * H, 118, 200), X = u => (x0 + u * H).toFixed(1), Y = v => (base - v * H).toFixed(1);
  const back = .3, tail = Math.min(W, x0 + 3.3 * H);
  const wave = `M-5 ${base + 4}L-5 ${base}L${X(0)} ${base}C${X(.62)} ${Y(-.02)} ${X(1.12)} ${Y(.26)} ${X(1.05)} ${Y(.68)}C${X(1.01)} ${Y(.85)} ${X(.84)} ${Y(.9)} ${X(.66)} ${Y(.7)}C${X(.74)} ${Y(.97)} ${X(1.02)} ${Y(1.03)} ${X(1.3)} ${Y(1)}C${X(1.9)} ${Y(.92)} ${X(2.4)} ${Y(back + .02)} ${tail.toFixed(1)} ${Y(back)}L${W + 5} ${Y(back)}L${W + 5} 340L-5 340Z`;
  const messy = 1 - h.windScore, bits = [];
  if (h.kind === 'offshore' && h.wind > 9) for (let i = 0; i < 4; i++) bits.push(`<path d="M${X(1 + i * .12)} ${Y(1.02 + i * .015)}q${(.3 * H + 8).toFixed(1)} ${(-10 - i * 5)} ${(.55 * H + 18 + i * 6).toFixed(1)} ${(-6 - i * 3)}"/>`);
  const chop = Math.round(messy * 9);
  for (let i = 0; i < chop; i++) { const cx = x0 + H * 1.5 + ((i * 67) % Math.max(60, W - x0 - H * 1.5)), cy = base - H * .12 + (i * 13) % 34; bits.push(`<path d="M${cx.toFixed(1)} ${cy.toFixed(1)}q5 -6 10 0t10 0"/>`); }
  const k = p / 100, px = 62;
  const sunX = 24 + f * 352, sunY = 160 - Math.sin(f * Math.PI) * 14;
  const rain = wet ? Array.from({ length: 16 }, (_, i) => `<path d="M${i * 26 + 8} ${138 + (i * 19) % 34}l-3 10"/>`).join('') : '';
  return `<svg viewBox="0 0 400 340" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Drawing to scale: a ${metres(h.face)} wave next to a 1.7 metre person">
    <rect width="400" height="340" fill="${sky}"/>
    ${cloudy ? '' : `<circle cx="${sunX.toFixed(0)}" cy="${sunY.toFixed(0)}" r="17" fill="#FFC62B"/>`}
    <g stroke="#7F9CAB" stroke-width="2" stroke-linecap="round">${rain}</g>
    <path d="M400 186L400 164C372 160 356 166 338 172C318 178 306 182 292 186Z" fill="#33664F"/>
    <rect y="185" width="400" height="155" fill="${seaBack}"/>
    <g class="lines" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="2" stroke-linecap="round"><path d="M20 206h34M150 201h22M262 208h40M352 200h26"/><path d="M96 224h26M205 220h36M318 228h30" style="animation-delay:-3s"/></g>
    <path d="M0 ${base - 14}C60 ${base - 20} 110 ${base - 8} ${x0 + 10} ${base + 2}L-5 ${base + 60}Z" fill="#F3D48F"/>
    <g class="roll" style="transform-origin:${x0.toFixed(0)}px ${base}px;animation-duration:${clamp(h.period * .8, 4, 11).toFixed(1)}s"><path d="${wave}" fill="#0B4F8A"/>
    <path d="M${X(1.05)} ${Y(.68)}C${X(1.01)} ${Y(.85)} ${X(.84)} ${Y(.9)} ${X(.66)} ${Y(.7)}C${X(.74)} ${Y(.97)} ${X(1.02)} ${Y(1.03)} ${X(1.3)} ${Y(1)}C${X(1.12)} ${Y(.98)} ${X(1.08)} ${Y(.86)} ${X(1.05)} ${Y(.68)}Z" fill="#fff"/>
    <g fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round">${bits.join('')}</g></g>
    <path d="M-5 310C50 302 110 ${base + 10} ${x0} ${base + 8}L${x0 + 60} 340L-5 340Z" fill="#F3D48F"/>
    <g transform="translate(${px} ${base + 6}) scale(${k.toFixed(3)})" fill="#0E2147">
      <circle cx="0" cy="-92" r="7.5"/>
      <path d="M-9 -80Q0 -85 9 -80L15 -52L10 -50L7 -66L7 -44L9 0L2 0L0 -38L-2 0L-9 0L-7 -44L-7 -66L-12 -48L-17 -50Z"/>
      <rect x="13" y="-66" width="9" height="46" rx="4.5" fill="#FFC62B" transform="rotate(6 17 -43)"/>
    </g>
  </svg>`;
}

function chart(day, W) {
  const hs = day.light, n = hs.length, cw = W / n, sel = hs.findIndex(h => h.hour === state.hour);
  const x = i => i * cw + cw / 2, win = day.win, out = [];
  const R = { top: 26, h: 78 }, V = { top: 158, h: 44 }, A = { top: 248 }, T = { top: 324, h: 38 }, H = 406;
  const nowIdx = day.date === state.now.date ? state.now.hour : -1;
  if (win && !win.flat && !win.out) for (const [w, cls, txt] of [[win.worst, 'wW', 'Worst'], [win.best, 'wB', 'Best']]) {
    const a = hs.findIndex(h => h.hour === w.from), b = a + w.hs.length;
    out.push(`<rect class="${cls}" x="${(a * cw).toFixed(1)}" y="0" width="${((b - a) * cw).toFixed(1)}" height="${R.top + R.h}"/><text class="wl" x="${((a + b) / 2 * cw).toFixed(1)}" y="16">${txt}</text>`);
  }
  if (sel >= 0) out.push(`<rect class="sel" x="${(sel * cw).toFixed(1)}" y="${R.top}" width="${cw.toFixed(1)}" height="${H - R.top - 20}"/>`);
  hs.forEach((h, i) => {
    const bh = Math.max(3, h.rating / 10 * R.h), bw = Math.min(24, cw - 3), by = R.top + R.h - bh, r = Math.min(4, bh);
    out.push(`<path class="t${tier(h.rating)}${h.hour < nowIdx ? ' past' : ''}" d="M${(x(i) - bw / 2).toFixed(1)} ${R.top + R.h}V${(by + r).toFixed(1)}q0 ${-r} ${r} ${-r}h${(bw - 2 * r).toFixed(1)}q${r} 0 ${r} ${r}V${R.top + R.h}Z"/>`);
  });
  out.push(`<line class="base" x1="0" x2="${W}" y1="${R.top + R.h}" y2="${R.top + R.h}"/>`);
  const line = (vals, box, lo, hi) => vals.map((v, i) => [x(i), box.top + box.h - (v - lo) / ((hi - lo) || 1) * box.h]);
  const path = p => 'M' + p.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L');
  const faces = hs.map(h => h.face), top = Math.max(1, ...faces), wp = line(faces, V, 0, top), pk = faces.indexOf(Math.max(...faces));
  out.push(`<text class="rl" x="0" y="${V.top - 28}">Wave size</text><path class="fill" d="${path(wp)}L${x(n - 1).toFixed(1)} ${V.top + V.h}L${x(0).toFixed(1)} ${V.top + V.h}Z"/><path class="ln" d="${path(wp)}"/><line class="base" x1="0" x2="${W}" y1="${V.top + V.h}" y2="${V.top + V.h}"/>`);
  out.push(`<circle class="dot" cx="${wp[pk][0].toFixed(1)}" cy="${wp[pk][1].toFixed(1)}" r="4.5"/><text class="vl" text-anchor="${pk < 2 ? 'start' : pk > n - 3 ? 'end' : 'middle'}" x="${(pk < 2 ? 0 : pk > n - 3 ? W : wp[pk][0]).toFixed(1)}" y="${(wp[pk][1] - 9).toFixed(1)}">${metres(faces[pk])}</text>`);
  out.push(`<text class="rl" x="0" y="${A.top - 18}">Wind, km/h</text>`);
  hs.forEach((h, i) => { out.push(`<path class="${h.kind === 'onshore' ? 'on' : h.kind === 'offshore' ? 'off' : 'cr'}" transform="translate(${x(i).toFixed(1)} ${A.top}) rotate(${(h.from + 180) % 360})" d="M0 -8L5.5 6L0 2.5L-5.5 6Z"/><text class="wn" x="${x(i).toFixed(1)}" y="${A.top + 24}">${Math.round(h.wind)}</text>`); });
  const td = hs.map(h => h.tide);
  if (td.every(num)) {
    const lo = Math.min(...td), hi = Math.max(...td), tp = line(td, T, lo, hi);
    out.push(`<text class="rl" x="0" y="${T.top - 27}">Tide</text><path class="ln2" d="${path(tp)}"/>`);
    for (const t of day.tides) {
      const i = t.t - hs[0].hour; if (i < 0 || i > n - 1) continue;
      const yy = t.high ? T.top - 6 : T.top + T.h + 16, xx = clamp(i * cw + cw / 2, 46, W - 46);
      out.push(`<text class="tl" x="${xx.toFixed(1)}" y="${yy}">${t.high ? 'High' : 'Low'} ${clockMin(t.t)}</text>`);
    }
  }
  hs.forEach((h, i) => { if (h.hour % 3 === 0) out.push(`<text class="ax" x="${x(i).toFixed(1)}" y="${H - 3}">${clock(h.hour).replace(' ', '')}</text>`); });
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${out.join('')}</svg>`;
}

/* ---------- page ---------- */
function render() {
  if (!state.data || !build()) return;
  const { spot, days } = cur(), day = today();
  if (state.hour === null || !day.light.some(h => h.hour === state.hour)) state.hour = defaultHour(day);
  $('msg').hidden = true; $('app').hidden = false;
  $('beach').value = spot.id; $('beachName').textContent = spot.name;
  for (const b of document.querySelectorAll('[data-rider]')) b.setAttribute('aria-pressed', b.dataset.rider === state.rider);

  $('days').innerHTML = days.map(d => {
    const o = dayOf(d.date), r = d.win ? d.win.best.rating : null;
    return `<button data-date="${d.date}" aria-pressed="${d.date === day.date}"><span class="dn">${d.date === state.now.date ? 'Today' : o.name.slice(0, 3)}</span><span class="dd">${o.d}</span><span class="chip t${r === null ? 0 : tier(r)}">${r === null ? '–' : r.toFixed(1)}</span></button>`;
  }).join('');

  const w = day.win, L = dayLabel(day.date);
  if (!w) $('picks').innerHTML = `<div class="pick none"><h2>Done for today</h2><p>It is too close to dark to paddle out. Tap tomorrow to plan ahead.</p></div>`;
  else {
    const card = (cls, title, win, bad) => `<button class="pick ${cls}" data-hour="${win.hs[Math.floor((win.hs.length - 1) / 2)].hour}"><h2>${title}</h2><span class="when">${span(win)}</span><span class="score"><b>${win.rating.toFixed(1)}</b> ${word(win.rating)}</span><span class="why">${esc(why(win, state.rider, bad))}</span></button>`;
    const reasons = [...new Set(day.light.filter(h => h.danger).map(h => h.danger.toLowerCase().replace(' for beginners', '')))].join(', ');
    $('picks').innerHTML = (w.out ? `<div class="pick none"><h2>${L === 'Today' ? 'Stay out for the rest of today' : 'Give this day a miss'}</h2><p>No good time here for ${state.rider === 'beginner' ? 'a beginner' : 'surfing'}: ${esc(reasons)}.</p></div>` : w.flat ? card('best wide', L === 'Today' ? 'Much the same for the rest of today' : 'Much the same all day', w.best, false) : card('best', w.best.rating < 4 ? 'Least bad time' : 'Best time', w.best, false) + card('worst', 'Worst time', w.worst, true)) +
      `<button class="pick big" data-hour="${w.big.hour}"><h2>Biggest waves</h2><span class="when">${metres(w.big.face)} around ${clock(w.big.hour)}</span><span class="why">${sizeWord(w.big.face)}${w.big.danger ? '. ' + w.big.danger + '.' : '.'}</span></button>`;
  }
  $('warn').innerHTML = warning(day);
  $('warn').hidden = !$('warn').innerHTML;

  drawChart();
  coast(day.date);
  $('table').innerHTML = `<table><thead><tr><th>Time</th><th>Rating</th><th>Waves</th><th>Wind</th><th>Air</th><th>Water</th></tr></thead><tbody>${day.light.map(h => `<tr><th>${clock(h.hour)}</th><td>${h.rating.toFixed(1)}</td><td>${metres(h.face)}</td><td>${Math.round(h.wind)} ${h.kind}</td><td>${Math.round(h.air)}°</td><td>${num(h.sst) ? Math.round(h.sst) + '°' : '–'}</td></tr>`).join('')}</tbody></table>`;
  $('patrol').innerHTML = `${spot.patrol ? 'Lifeguards patrol here in the summer holidays, usually 9 am to 5 pm.' : 'This beach is not on the council lifeguard list. The closest patrolled beaches are ' + (spot.id === 'cuttagee' ? 'Camel Rock and Tathra.' : 'Short Point and Main Beach.')}${spot.hazard ? ` Beachsafe rates it ${spot.hazard} out of 10 for hazards.` : ''} <a href="${spot.url}" target="_blank" rel="noopener">Check today’s patrol on Beachsafe</a>`;
  $('updated').textContent = 'Forecast loaded ' + new Date(state.data.at).toLocaleString('en-AU', { timeZone: 'Australia/Sydney', weekday: 'short', hour: 'numeric', minute: '2-digit' });
  $('stale').hidden = !state.saved;
  tuneBox(); alertBox();
  renderHour();
}
function warning(day) {
  const hs = day.light.filter(h => day.date !== state.now.date || h.hour >= state.now.hour);
  const bits = [], gust = Math.max(0, ...hs.map(h => h.gust || 0)), sea = Math.max(0, ...hs.map(h => h.sea || 0));
  if (hs.some(h => h.storm)) bits.push('possible thunderstorms');
  if (gust >= 60) bits.push(`gusts to ${Math.round(gust)} km/h`);
  if (sea >= 2.5) bits.push(`${metres(sea)} seas offshore`);
  const soon = cur().days.indexOf(day) < 3, bom = soon ? state.warnings : [], out = [];
  if (bits.length) {
    const t = bits.length > 1 ? bits.slice(0, -1).join(', ') + ' and ' + bits[bits.length - 1] : bits[0];
    out.push(`<p><strong>Rough day.</strong> ${t[0].toUpperCase() + t.slice(1)}. Stay off the rocks${bom.length ? '.' : ' and check <a href="https://www.bom.gov.au/weather-and-climate/warnings-and-alerts" target="_blank" rel="noopener">BOM warnings</a> before you go.'}</p>`);
  }
  if (bom.length) out.push(`<p><strong>BOM warnings out now.</strong> Tap to see the days and coasts they cover.</p><ul>${bom.map(w => `<li><a href="${esc(w.url)}" target="_blank" rel="noopener">${esc(w.title)}</a></li>`).join('')}</ul>`);
  return out.join('');
}
async function loadWarnings() {
  try {
    const j = await getJSON('/api/warnings');
    state.warnings = (Array.isArray(j.warnings) ? j.warnings : []).filter(w => typeof w.title === 'string' && /^https:\/\/([a-z]+\.)?bom\.gov\.au\//.test(w.url));
    if (state.built) { $('warn').innerHTML = warning(today()); $('warn').hidden = !$('warn').innerHTML; }
  } catch (e) { }
}
function drawChart() {
  const el = $('chart'), day = today(), W = Math.max(280, Math.round(el.clientWidth || 360));
  el.innerHTML = chart(day, W);
  const h = day.light.find(q => q.hour === state.hour);
  el.setAttribute('aria-valuemin', day.light[0].hour); el.setAttribute('aria-valuemax', day.light[day.light.length - 1].hour);
  el.setAttribute('aria-valuenow', h.hour); el.setAttribute('aria-valuetext', `${clock(h.hour)}, rating ${h.rating.toFixed(1)} out of 10, waves ${metres(h.face)}`);
}
function renderHour() {
  const { spot } = cur(), day = today(), h = day.light.find(q => q.hour === state.hour), o = dayOf(day.date);
  const isNow = day.date === state.now.date && h.hour === state.now.hour, at = isNow ? 'now' : 'at ' + clock(h.hour);
  $('scene').innerHTML = scene(h, day);
  $('at').textContent = isNow ? 'Right now' : `${dayLabel(day.date)}, ${clock(h.hour)}`;
  $('rate').textContent = h.rating.toFixed(1);
  $('rword').textContent = h.danger || word(h.rating);
  $('hero').classList.toggle('danger', !!h.danger);
  $('size').textContent = metres(h.face); $('sword').textContent = sizeWord(h.face);
  const next = day.tides.find(t => t.t > h.hour), i = day.all.findIndex(q => q.hour === h.hour), nx = day.all[i + 1] || day.all[i], pv = day.all[i + 1] ? h : day.all[i - 1];
  const rising = nx.tide > pv.tide;
  const row = (k, v, s) => `<div><dt>${k}</dt><dd>${v}<small>${s}</small></dd></div>`;
  $('hourTitle').textContent = isNow ? 'Conditions now' : `Conditions at ${clock(h.hour)}`;
  $('facts').innerHTML =
    row('Air', num(h.air) ? Math.round(h.air) + '°' : '–', h.rain >= .2 ? h.rain.toFixed(1) + ' mm of rain this hour' : h.code >= 95 ? 'Storm risk' : h.code >= 3 ? 'Cloudy' : 'Mostly clear') +
    row('Water', num(h.sst) ? Math.round(h.sst) + '°' : '–', num(h.sst) ? wetsuit(h.sst) : 'No reading') +
    row('Waves', metres(h.face), `${Math.round(h.period)} seconds apart, ${metres(h.sea)} out at sea from the ${compass(h.seaDir)}`) +
    row('Wind', Math.round(h.wind) + ' km/h', `From the ${compass(h.from)}, ${h.kind}. Gusts ${Math.round(h.gust)}`) +
    row('Tide', num(h.tide) ? (rising ? 'Rising' : 'Falling') : '–', next ? `${next.high ? 'High' : 'Low'} around ${clockMin(next.t)}` : 'Next turn is after midnight') +
    row('UV', num(h.uv) ? String(Math.round(h.uv)) : '–', num(h.uv) && Math.round(h.uv) >= 3 ? 'Sunscreen and a rashie' : 'Low');
  const s = shark(spot, h, day, o.m), wh = whale(h, o.m);
  $('sharkTitle').textContent = `Shark chance ${at}`;
  $('sharkMeter').innerHTML = [1, 2, 3, 4, 5].map(i => `<i class="${i <= s.n ? 'on' : ''}"></i>`).join('');
  $('sharkMeter').setAttribute('aria-label', `${s.n} out of 5`);
  $('sharkLabel').textContent = s.label;
  $('sharkWhy').innerHTML = s.reasons.map(r => `<li>${esc(r)}</li>`).join('');
  $('whaleTitle').textContent = `Whale chance in ${MONTHS[o.m]}`;
  $('whaleLabel').textContent = wh.label;
  $('whaleText').textContent = wh.season + ' ' + wh.look;
  $('whaleBars').innerHTML = WHALE.map((v, i) => `<span class="${i === o.m ? 'on' : ''}"><i style="height:${8 + v * 14}px"></i>${MONTHS[i][0]}</span>`).join('');
}
function coast(date) {
  const rows = state.built.map(b => ({ b, d: b.days.find(x => x.date === date) })).filter(r => r.d && r.d.win);
  const lead = rows.length ? rows.reduce((a, r) => r.d.win.best.rating > a.d.win.best.rating ? r : a) : null;
  $('coastTitle').textContent = date === state.now.date ? 'Along the coast today' : 'Along the coast ' + (dayLabel(date) === 'Tomorrow' ? 'tomorrow' : 'on ' + dayLabel(date));
  $('coastLead').textContent = lead ? (lead.d.win.out || lead.d.win.best.rating < 2 ? 'Nowhere is worth it. Pick another day above.' : lead.d.win.best.rating < 4 ? `Nowhere looks good. ${lead.b.spot.name} is the least bad, ${span(lead.d.win.best)}.` : `Best pick is ${lead.b.spot.name}, ${span(lead.d.win.best)}.`) : 'Too close to dark for today. Pick another day above.';
  $('coast').innerHTML = rows.map(({ b, d }) => `<li><button data-beach="${b.spot.id}" aria-current="${b.spot.id === state.beach}"><span class="chip t${tier(d.win.best.rating)}">${d.win.best.rating.toFixed(1)}</span><span class="cn"><b>${b.spot.name}</b> ${b.spot.place === b.spot.name ? '' : b.spot.place}${b.spot.learn ? '<em>Good for learners</em>' : ''}</span><span class="cw">${metres(d.win.best.hs.reduce((s, h) => s + h.face, 0) / d.win.best.hs.length)}<small>${span(d.win.best)}</small></span></button></li>`).join('');
  let best = null, big = null;
  for (const b of state.built) for (const d of b.days) if (d.win) {
    if (!best || d.win.best.rating > best.v) best = { v: d.win.best.rating, b, d };
    if (!big || d.win.big.face > big.v) big = { v: d.win.big.face, b, d };
  }
  const go = (o, t, s) => `<button data-beach="${o.b.spot.id}" data-date="${o.d.date}"><h3>${t}</h3><span>${s}</span></button>`;
  $('week').innerHTML = best ? go(best, 'Best session this week', `${best.b.spot.name}, ${dayLabel(best.d.date).toLowerCase() === 'today' ? 'today' : dayLabel(best.d.date)}, ${span(best.d.win.best)}. Rated ${best.v.toFixed(1)}.`) + go(big, 'Biggest waves this week', `${big.b.spot.name}, ${dayLabel(big.d.date)}, around ${clock(big.d.win.big.hour)}. ${metres(big.v)}, ${sizeWord(big.v).toLowerCase()}.`) : '';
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
  const { spot } = cur(), d = today(), w = d.win, L = dayLabel(d.date), url = `${location.origin}/?beach=${spot.id}&date=${d.date}`;
  const text = !w || w.out ? `${spot.name}, ${L}: give it a miss.` : `${spot.name}, ${L}: best surf ${span(w.best)}, ${w.best.rating.toFixed(1)} out of 10. ${why(w.best, state.rider, false)}`;
  try {
    if (navigator.share) await navigator.share({ title: 'Tura Surf', text, url });
    else { await navigator.clipboard.writeText(text + ' ' + url); say('Copied. Paste it to a mate.'); }
  } catch (e) { if (e.name !== 'AbortError') say('Sharing isn’t working here. You can copy the web address instead.'); }
}
let sayT; function say(t) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(sayT); sayT = setTimeout(() => { el.hidden = true; }, 4500); }

/* ---------- alerts at 6 pm the day before ---------- */
const canAlert = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const MIN = { 4: 'Okay or better', 6: 'Good or better', 8: 'Cracking only' };
const post = async body => { const r = await fetch('/api/alerts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw new Error('HTTP ' + r.status); };
function alertBox() {
  const { spot } = cur(), a = state.alerts, on = a && SPOTS.find(s => s.id === a.beach), same = on && a.beach === spot.id && a.rider === state.rider && a.min === +$('min').value;
  $('alertText').textContent = !canAlert ? 'This browser can’t show alerts. On Android, open the app in Chrome. On iPhone, add it to your Home Screen first.'
    : on ? `On for ${on.name}, ${a.rider}, ${MIN[a.min].toLowerCase()}. If tomorrow makes the cut, you’ll hear at 6 pm.` : 'Get a message at 6 pm if tomorrow is worth getting up for.';
  $('alertPick').hidden = !canAlert;
  $('alertOn').hidden = !canAlert || same; $('alertOn').textContent = on ? `Switch to ${spot.name}, ${state.rider}` : `Turn on for ${spot.name}`;
  $('alertOff').hidden = !on;
}
async function saveAlerts(quiet) {
  const prev = state.alerts, next = quiet ? prev : { id: prev ? prev.id : crypto.randomUUID(), beach: state.beach, rider: state.rider, min: +$('min').value };
  const reg = await navigator.serviceWorker.ready, key = (await getJSON('/api/alerts')).key;
  const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  let sub = await reg.pushManager.getSubscription();
  if (sub && sub.options.applicationServerKey && String(new Uint8Array(sub.options.applicationServerKey)) !== String(raw)) { await sub.unsubscribe(); sub = null; }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
  await post({ op: 'on', ...next, tune: state.tune[next.beach] || 1, sub: sub.toJSON() });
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

function setHour(h) { if (h === state.hour) return; state.hour = h; drawChart(); renderHour(); }

function fail() {
  if (state.data) { state.saved = true; render(); return; }
  $('app').hidden = true; $('msg').hidden = false;
  $('msgText').textContent = window.self !== window.top ? 'This preview can’t reach the forecast. Open the app from its own web address to see live numbers.' : 'The forecast didn’t load. Check your internet and try again.';
  $('retry').hidden = false;
}
async function load(force) {
  if (state.busy) return;
  loadWarnings();
  const old = state.data || store.get('data'), nowDate = sydneyNow().date;
  if (goodData(old) && old.at && old.wx[0].daily.time.some(t => t >= nowDate)) { state.data = old; state.saved = false; render(); if (!force && Date.now() - old.at < 30 * 60e3) return; }
  state.busy = true; $('refresh').disabled = true; $('refresh').textContent = 'Loading…';
  if (!state.data) { $('msg').hidden = false; $('retry').hidden = true; $('msgText').textContent = 'Checking the swell…'; }
  try { state.data = await fetchAll(); state.saved = false; store.set('data', state.data); render(); }
  catch (e) { console.warn(e); fail(); }
  finally { state.busy = false; $('refresh').disabled = false; $('refresh').textContent = 'Refresh'; }
}

function start() {
  $('beach').innerHTML = SPOTS.map(s => `<option value="${s.id}">${s.name}${s.place === s.name ? '' : ', ' + s.place}</option>`).join('');
  $('beach').addEventListener('change', e => { state.beach = e.target.value; store.set('beach', state.beach); state.hour = null; render(); });
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.rider) { state.rider = b.dataset.rider; store.set('rider', state.rider); render(); return; }
    if (b.dataset.beach) { state.beach = b.dataset.beach; store.set('beach', state.beach); if (b.dataset.date) state.date = b.dataset.date; state.hour = null; render(); window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); return; }
    if (b.dataset.date) { state.date = b.dataset.date; state.hour = null; render(); const c = $('days').querySelector('[aria-pressed=true]'); if (c) { c.focus({ preventScroll: true }); c.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } return; }
    if (b.dataset.hour) { setHour(+b.dataset.hour); return; }
    if (b.id === 'tuneOk') { say('Good to know. Nothing changed.'); return; }
    if (b.id === 'tuneReset') { setTune(0); return; }
    if (b.dataset.tune) { setTune(+b.dataset.tune); say(`Changed. Tap again if it’s still ${+b.dataset.tune < 0 ? 'smaller' : 'bigger'}.`); return; }
  });
  const el = $('chart'); let drag = false;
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
  $('refresh').addEventListener('click', () => load(true)); $('retry').addEventListener('click', () => load(true));
  let w = innerWidth; addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; if (state.built) drawChart(); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(false); });
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && window.self === window.top) navigator.serviceWorker.register('./sw.js').catch(() => { });
  load(false);
}
start();
