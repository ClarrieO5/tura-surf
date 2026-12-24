// "Pick a beach": search, suggestions, and the compass for a beach the app has to work out from the map.
import { KNOWN, near, apart, dress, pickedId, readId, label, compass, esc, getJSON } from './model.js';
import { loadCoast, nearCoast, placeBeach, placeFacing } from './coast.js';
const $ = id => document.getElementById(id), plain = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const ABBR = { 'New South Wales': 'NSW', Victoria: 'VIC', Queensland: 'QLD', 'South Australia': 'SA', 'Western Australia': 'WA', Tasmania: 'TAS', 'Northern Territory': 'NT' };
const ORDER = ['NSW', 'QLD', 'VIC', 'SA', 'WA', 'TAS'], POINTS = ['NW', 'N', 'NE', 'W', '', 'E', 'SW', 'S', 'SE'], BEARING = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 };
let ask = null, places = [], turn = 0, timer = 0, draft = null;

const row = (s, extra = '') => `<li><button type="button" data-pick="${esc(s.id)}"${ask.spot && ask.spot.id === s.id ? ' aria-current="true"' : ''}><b>${esc(s.name)}</b><span>${esc([s.place, s.st].filter(Boolean).join(', '))}</span></button>${extra}</li>`;
const block = (title, rows) => rows ? `<h3>${title}</h3><ul class="rows">${rows}</ul>` : '';
function suggestions() {
  const { mine, spot } = ask, have = new Set(mine.map(s => s.id)), by = spot ? near(spot, 120, 6).filter(s => !have.has(s.id)) : [], order = spot ? [spot.st, ...ORDER.filter(s => s !== spot.st)] : ORDER;
  const bin = s => ask.drop && mine.length > 1 && !(spot && spot.id === s.id) ? `<button type="button" class="bin" data-drop="${esc(s.id)}" aria-label="Remove ${esc(s.name)}"><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></button>` : '';
  $('found').innerHTML = block('Your beaches', mine.map(s => row(s, bin(s))).join('')) + block(spot ? `Near ${esc(spot.name)}` : '', by.map(s => row(s)).join(''))
    + order.map(st => { const p = KNOWN.filter(s => s.st === st && s.popular); return p.length ? `<h3>Popular in ${st}</h3><div class="names">${p.map(s => `<button type="button" data-pick="${s.id}">${esc(s.name)}</button>`).join('')}</div>` : ''; }).join('');
}
/* well-known beaches first, straight away */
function matches(q) {
  const score = s => { const n = plain(s.name), p = plain(s.place), a = `${n} ${p} ${s.st.toLowerCase()}`; return n.startsWith(q) ? 0 : ` ${n}`.includes(' ' + q) ? 1 : p.startsWith(q) || ` ${p}`.includes(' ' + q) ? 2 : q.split(' ').every(w => ` ${a}`.includes(' ' + w)) ? 3 : 9; };
  return [...ask.mine.filter(s => s.picked), ...KNOWN].map(s => [score(s), s]).filter(v => v[0] < 9).sort((a, b) => a[0] - b[0]).slice(0, 9).map(v => v[1]);
}
/* then any town, suburb or beach in Australia that is near the ocean */
async function lookUp(q) {
  const ask1 = async name => (await getJSON(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=12&countryCode=AU&language=en&format=json`, { ms: 8000, tries: 2 })).results || [];
  const [rings, first] = await Promise.all([loadCoast(), ask1(q)]), short = q.replace(/ (beach|point|bay|surf)$/, '');
  const coastal = l => l.filter(p => p && Number.isFinite(p.latitude) && Number.isFinite(p.longitude) && ABBR[p.admin1] && !/^(PRK|RES|SCH|RSTN|AIR|HTL|STM|LK|RSV|MT|HLL|CRK)/.test(p.feature_code || '') && nearCoast(rings, p.latitude, p.longitude));
  let list = coastal(first); if (!list.length && short !== q && short.length > 2) list = coastal(await ask1(short));
  const out = [];
  for (const p of list) {
    const at = { lat: p.latitude, lon: p.longitude, name: label(p.name, 'My beach'), st: ABBR[p.admin1] }, w = plain(p.name).split(' ')[0];
    if (KNOWN.some(s => apart(s, at) < 3.5 && ` ${plain(s.name)} ${plain(s.place)} `.includes(` ${w} `)) || out.some(o => o.name === at.name && apart(o, at) < 8)) continue;
    const area = label(String(p.admin2 || '').replace(/ (Shire|City|Regional) Council$| (Shire|City|Regional)$|^(City|Shire) of /g, '').replace(/^(City|Shire) of /, ''), '');
    out.push({ ...at, area: area && plain(area) !== plain(at.name) ? area : '' });
  }
  return out.slice(0, 8);
}
async function search() {
  const q = plain($('q').value), me = ++turn; clearTimeout(timer); places = [];
  if (q.length < 2) { suggestions(); return; }
  const top = matches(q), head = top.length ? `<ul class="rows">${top.map(s => row(s)).join('')}</ul>` : '';
  $('found').innerHTML = head + (q.length > 2 ? '<p class="soft" role="status">Looking for more places…</p>' : ''); if (q.length < 3) return;
  timer = setTimeout(async () => {
    let list = null; try { list = await lookUp(q); } catch (e) { console.warn(e); }
    if (me !== turn || !ask) return; places = list || [];
    const more = places.map((p, i) => `<li><button type="button" data-place="${i}"><b>${esc(p.name)}</b><span>${esc([p.area, p.st].filter(Boolean).join(', '))}</span></button></li>`).join('');
    $('found').innerHTML = head + (more ? (head ? '<h3>More places by the ocean</h3>' : '') + `<ul class="rows">${more}</ul>` : `<p class="soft" role="status">${!list ? 'Searching for more places needs internet.' : head ? 'That’s all of them.' : 'Nothing by the ocean with that name. Check the spelling, or try the closest town.'}</p>`);
  }, 380);
}
const make = (q, name, place) => { const s = dress({ name, place, lat: q.lat, lon: q.lon, face: q.face, open: q.open, sea: q.sea, picked: 1 }); s.id = pickedId(s); return s; };
/* a town or suburb: find its beach on the map */
async function usePlace(p) {
  $('found').innerHTML = `<p class="soft" role="status">Finding the beach at ${esc(p.name)}…</p>`; await new Promise(ok => setTimeout(ok, 30));
  let q = null; try { q = placeBeach(await loadCoast(), p.lat, p.lon); } catch (e) { console.warn(e); }
  if (!ask) return;
  if (!q) {
    const by = near(p, 80, 5); $('found').innerHTML = `<p class="soft" role="status">${esc(p.name)} is too tucked away for ocean waves.${by.length ? ' These are close by.' : ' Try a beach on the open coast.'}</p>${by.length ? `<ul class="rows">${by.map(s => row(s)).join('')}</ul>` : ''}`; return;
  }
  confirm(make(q, p.name, p.area), { lat: p.lat, lon: p.lon, far: q.away });
}
function confirm(spot, from) {
  draft = { spot, base: spot, far: from ? from.far : 0 }; $('findForm').hidden = true; $('facing').hidden = false; $('findTitle').textContent = spot.name;
  $('facingNote').textContent = draft.far >= 3 ? `The closest ocean beach is ${Math.round(draft.far)} km away, so this uses that one.` : ''; $('facingNote').hidden = !$('facingNote').textContent;
  rose(); $('findTitle').focus({ preventScroll: true }); $('find').scrollTop = 0;
}
function rose() {
  const near8 = Math.round(draft.spot.face / 45) % 8 * 45;
  $('rose').innerHTML = POINTS.map(p => p ? `<button type="button" data-face="${BEARING[p]}" aria-pressed="${BEARING[p] === near8}" aria-label="${compass(BEARING[p])}">${p}</button>` : `<span aria-hidden="true"><svg viewBox="-20 -20 40 40" width="58" height="58"><path transform="rotate(${draft.spot.face})" d="M0 -17L11 13L0 6L-11 13Z" fill="#45E6D8"/></svg></span>`).join('');
  $('facingSays').textContent = `Looks out to the ${compass(draft.spot.face)}.`;
}
async function setFace(deg) {
  const b = draft.base; if (Math.round(b.face / 45) % 8 * 45 === deg) { draft.spot = b; rose(); return; }
  let q = null; try { q = placeFacing(await loadCoast(), b.lat, b.lon, deg, 3); } catch (e) { console.warn(e); }
  if (!draft) return; if (q) draft.spot = make(q, b.name, b.place); rose();
}
function finish(spot) { const a = ask; if (!a) return; ask = null; draft = null; turn++; clearTimeout(timer); $('find').close(); a.done(spot || null); }

/* o: title, must (no way out without a beach), mine, spot (the current one), fix (only change its direction), done(spot or null), drop(id) */
export function findBeach(o) {
  ask = o; draft = null; $('findTitle').textContent = o.title; $('q').value = ''; $('findForm').hidden = false; $('facing').hidden = true; $('findClose').hidden = !!o.must;
  if (o.fix) confirm(o.fix); else suggestions();
  if (!$('find').open) $('find').showModal(); $('find').scrollTop = 0;
}
/* a shared link to a beach that isn't on the list: its position and direction are in the link */
export async function fromLink(id, name) { const at = readId(id), q = at && placeFacing(await loadCoast(), at.lat, at.lon, at.face, 3); return q ? { ...make({ ...q, ...at }, name, ''), id } : null; }
export function setupFind() {
  $('findForm').addEventListener('submit', e => { e.preventDefault(); $('q').blur(); });
  $('q').addEventListener('input', search); $('q').addEventListener('focus', () => { loadCoast().catch(() => { }); });
  $('findClose').addEventListener('click', () => { if (draft && !ask.fix) { draft = null; $('findTitle').textContent = ask.title; $('findForm').hidden = false; $('facing').hidden = true; search(); } else finish(); });
  $('facingBack').addEventListener('click', () => { if (ask.fix) { finish(); return; } draft = null; $('findTitle').textContent = ask.title; $('findForm').hidden = false; $('facing').hidden = true; search(); });
  $('find').addEventListener('cancel', e => { e.preventDefault(); if (ask && !ask.must) finish(); });
  $('facingGo').addEventListener('click', () => finish(draft.spot));
  $('find').addEventListener('click', e => {
    if (e.target === $('find') && ask && !ask.must) { finish(); return; }   // tapped outside the panel
    const b = e.target.closest('button'); if (!b || !ask) return; e.stopPropagation();
    if (b.dataset.pick) finish(KNOWN.find(s => s.id === b.dataset.pick) || ask.mine.find(s => s.id === b.dataset.pick));
    else if (b.dataset.place) usePlace(places[+b.dataset.place]);
    else if (b.dataset.drop) { ask.mine = ask.drop(b.dataset.drop); suggestions(); }
    else if (b.dataset.face) setFace(+b.dataset.face);
  });
}
