// Little inked side views of the beach: sand on the left, open sea on the right, and the kind of wave that is breaking today.
// Every wave is drawn in its own units (u along, v up, 1 = its height) and travels to the left, towards the sand.
const W = 340, H = 126, Y = 88, INK = '#0B2320', SEA = '#1F7A74', DEEP = '#15574F', LIGHT = '#4FB8A6', PALE = '#8FD6C4', FOAM = '#FFF9EA', SHADE = '#B9DCCB', SAND = '#E8C284';
const n = v => +v.toFixed(1), cap = (v, a, b) => Math.min(b, Math.max(a, v));
const at = (x, s, y = Y) => {
  const d = t => t.replace(/(-?[\d.]+) (-?[\d.]+)/g, (m, u, v) => n(x + u * s) + ' ' + n(y - v * s));
  const shape = (t, fill, w = 2.2) => `<path d="${d(t)}" fill="${fill}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"/>`;
  const body = (t, fill) => { const q = d(t), a = q.match(/-?[\d.]+/g), low = n(y + 5); return `<path d="${q}V${low}H${a[0]}Z" fill="${fill}"/><path d="${q}" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`; };
  const line = (t, c, w = 2) => `<path d="${d(t)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  /* white water: round lumps with one ink edge around the lot, and a shaded underside */
  const foam = list => { const dots = (q, c, dx = 0, dy = 0, k = 1) => list.map(([u, v, r]) => `<circle cx="${n(x + (u + dx) * s)}" cy="${n(y - (v + dy) * s)}" r="${n(Math.max(.8, r * s * k + q))}"/>`).join('').replace(/^/, `<g fill="${c}">`) + '</g>'; return dots(1.9, INK) + dots(0, SHADE) + dots(-.2, FOAM, -.018, .045, .84); };
  const drops = list => `<g fill="${FOAM}" stroke="${INK}" stroke-width="1.3">${list.map(([u, v, r]) => `<circle cx="${n(x + u * s)}" cy="${n(y - v * s)}" r="${n(Math.max(1.5, r * s))}"/>`).join('')}</g>`;
  return { shape, body, line, foam, drops };
};
/* a line of white water still rolling in after the wave has broken */
const bore = (x, s) => at(x, s).foam([[-.95, .1, .12], [-.72, .24, .2], [-.42, .36, .27], [-.08, .38, .28], [.26, .3, .24], [.58, .2, .18], [.86, .1, .12]]) + at(x, s).line('M-.62 .22C-.56 .32 -.42 .34 -.34 .24M-.18 .3C-.1 .42 .08 .42 .14 .3M.32 .2C.4 .28 .5 .26 .56 .16', '#8DBDAE', 1.5);
const swell = (x, s) => { const w = at(x, s); return w.body('M-2.6 0C-1.3 0 -.8 1 .1 1C.9 1 1.5 0 3 0', SEA) + w.line('M-.75 .5C-.45 .82 -.2 .9 .05 .9', LIGHT, 2.2) + w.line('M.5 .72C.85 .5 1.1 .3 1.5 .15', DEEP, 1.8); };

/* what's left of the last wave, sliding up to the sand */
const wash = (x, k = 1) => at(x, 20 * k).foam([[-.72, 0, .1], [-.52, .08, .19], [-.24, .04, .15], [.02, .13, .24], [.34, .07, .19], [.6, .02, .12], [.9, .03, .11], [1.12, 0, .07]]);

const DRAW = {
  crumble(x, s) {
    const w = at(x, s); return w.body('M-2.2 0C-1.4 0 -.86 .06 -.6 .34C-.4 .58 -.3 1.03 .1 1.04C.54 1.02 1.1 .06 2.9 0', SEA)
      + w.shape('M-1.7 0C-1 .02 -.68 .16 -.52 .42C-.38 .68 -.2 .9 .02 .94C.06 .5 -.2 .14 -.8 0Z', LIGHT, 0)
      + w.line('M-1.02 .02C-.5 .08 -.22 .3 -.1 .64M-.56 0C-.12 .1 .1 .34 .16 .64', SEA, 2) + w.line('M.56 .7C.8 .5 1.04 .32 1.44 .15M.46 .44C.68 .3 .88 .17 1.1 .08', LIGHT, 2)
      + w.line('M.2 .98C.4 .97 .54 .86 .68 .72M.18 .86C.32 .82 .4 .72 .48 .62M.16 .74C.24 .7 .28 .64 .32 .58', FOAM, 2.4)
      + w.foam([[.2, 1.05, .07], [.06, 1.08, .12], [-.12, 1.07, .16], [-.32, 1, .19], [-.5, .86, .2], [-.64, .68, .19], [-.72, .5, .16], [-.76, .35, .12], [-.8, .23, .08], [-.02, .92, .1], [-.18, .84, .15], [-.34, .7, .17], [-.48, .54, .16], [-.58, .38, .12], [-.12, .7, .07], [-.24, .56, .08], [-.38, .4, .07]])
      + w.line('M-.4 1.02C-.32 1.12 -.18 1.1 -.16 .98M-.68 .82C-.62 .92 -.48 .9 -.46 .78M-.42 .8C-.34 .88 -.22 .84 -.22 .74M-.74 .54C-.68 .64 -.56 .6 -.56 .5M-.5 .56C-.44 .62 -.34 .6 -.34 .5M-.14 .98C-.08 1.04 0 1.02 .02 .94', '#8DBDAE', 1.6)
      + w.foam([[-1.36, .01, .08], [-1.2, .06, .12], [-1.02, .08, .14], [-.84, .05, .12], [-.7, 0, .08]])
      + w.drops([[-.84, .92, .035], [-.94, .66, .04], [-.98, .42, .03], [-.6, 1.14, .03], [-1.1, .3, .03]]);
  },
  roll(x, s) {
    const w = at(x, s); return w.body('M-2.5 0C-1.5 0 -.5 -.06 -.24 .34C-.14 .56 -.24 .74 -.6 .6C-.56 .9 -.24 1.06 .12 1.03C.62 .98 1.1 .1 3 0', SEA)
      + w.shape('M-1.3 -.05C-.6 -.02 -.24 .1 -.12 .4C-.04 .62 -.16 .78 -.4 .74C-.2 .92 .06 .84 .14 .58C.2 .3 -.1 .0 -.7 -.06Z', LIGHT, 0)
      + w.line('M-.7 -.02C-.2 .04 .1 .26 .12 .58M-.2 -.02C.2 .1 .36 .34 .34 .66', SEA, 2) + w.line('M.5 .74C.76 .55 1 .34 1.44 .17M.54 .46C.76 .32 .96 .18 1.2 .09', LIGHT, 2)
      + w.foam([[.1, 1.04, .07], [-.06, 1.05, .1], [-.22, 1, .12], [-.38, .91, .13], [-.51, .78, .14], [-.6, .62, .13], [-.66, .47, .1], [-.7, .34, .07], [-.5, .6, .09]])
      + w.line('M-.42 .94C-.34 .98 -.26 .94 -.26 .88M-.62 .72C-.54 .78 -.46 .74 -.46 .66', '#8DBDAE', 1.5)
      + w.foam([[-1.12, .02, .09], [-.95, .08, .13], [-.76, .06, .12], [-.6, .01, .08]]) + w.drops([[-.86, .4, .035], [-.78, .24, .03], [-1.08, .24, .035]]);
  },
  barrel(x, s) {
    const w = at(x, s); return w.body('M-3 0C-2 0 -1.4 0 -.9 -.03C-.2 0 .42 .1 .4 .5C.36 .82 -.1 .92 -.5 .78C-.86 .64 -1.06 .4 -1.12 .06C-1.34 .5 -1.02 1.16 -.16 1.14C.6 1.12 1 .1 3 0', SEA)
      + w.shape('M-1.12 .06C-1.06 .4 -.86 .64 -.5 .78C-.1 .92 .36 .82 .4 .5C.42 .1 -.2 0 -.9 -.04Z', INK)
      + w.shape('M-.98 .02C-.88 .34 -.68 .56 -.42 .66C-.1 .76 .2 .68 .22 .44C.22 .16 -.24 .06 -.84 .0Z', DEEP, 0) + w.shape('M-.84 .04C-.74 .28 -.56 .44 -.36 .5C-.14 .56 .02 .5 .02 .36C.02 .18 -.3 .1 -.72 .04Z', SEA, 0) + w.shape('M-.7 .07C-.6 .24 -.46 .34 -.34 .37C-.2 .4 -.12 .36 -.14 .27C-.18 .16 -.4 .1 -.6 .07Z', '@glow', 0)
      + w.line('M-.96 .5C-.7 .82 -.3 .98 .08 .94C.4 .9 .58 .7 .6 .42M-1.04 .66C-.78 1 -.4 1.08 -.02 1.04', LIGHT, 2.3) + w.line('M.56 .72C.8 .52 1.06 .32 1.5 .16M.78 .36C.94 .25 1.08 .17 1.28 .09', LIGHT, 2)
      + w.line('M-1.16 .16C-1.28 .56 -.98 1.09 -.16 1.08', FOAM, 3.2)
      + w.line('M-.1 1.22C.2 1.3 .5 1.28 .8 1.18M.24 1.12C.5 1.16 .72 1.12 .96 1.02M-.3 1.3C-.1 1.38 .1 1.4 .3 1.38', FOAM, 2.2)
      + w.foam([[-1.02, .02, .09], [-1.16, .08, .13], [-1.34, .16, .15], [-1.52, .1, .14], [-1.68, .03, .1], [-1.3, .32, .09], [-1.48, .28, .08]]) + w.drops([[-1.64, .3, .035], [-1.42, .46, .035], [-1.78, .18, .03], [-1.26, .48, .03]]);
  },
  dump(x, s) {
    const w = at(x, s); return w.body('M-2.6 0C-1.7 0 -1.2 0 -.7 -.03C-.1 -.02 .24 .14 .2 .46C.16 .72 -.1 .84 -.36 .74C-.62 .62 -.72 .4 -.74 .06C-.98 .5 -.82 1.14 -.06 1.12C.56 1.1 .86 .1 2.7 0', SEA)
      + w.shape('M-.74 .06C-.72 .4 -.62 .62 -.36 .74C-.1 .84 .16 .72 .2 .46C.24 .14 -.1 -.02 -.7 -.04Z', INK) + w.shape('M-.62 .04C-.58 .32 -.48 .5 -.3 .58C-.1 .66 .06 .56 .08 .4C.08 .16 -.2 .04 -.6 .02Z', DEEP, 0)
      + w.line('M-.7 .56C-.56 .84 -.28 .98 0 .94C.26 .88 .4 .68 .4 .4M-.78 .7C-.62 .98 -.34 1.08 -.02 1.03', LIGHT, 2.3) + w.line('M.46 .68C.68 .48 .92 .3 1.3 .15M.66 .34C.8 .24 .94 .15 1.12 .08', LIGHT, 2)
      + w.line('M-.8 .2C-.92 .56 -.74 1.07 -.06 1.06', FOAM, 3.4)
      + w.foam([[-.5, 0, .09], [-.64, .06, .14], [-.84, .16, .19], [-1.08, .2, .2], [-1.32, .12, .18], [-1.54, .04, .12], [-.98, .42, .14], [-1.2, .44, .13], [-1.4, .34, .1], [-1.1, .62, .09], [-1.34, .56, .06], [-.92, .6, .07]])
      + w.line('M-1.04 .34C-.96 .42 -.86 .38 -.86 .28M-1.3 .28C-1.22 .36 -1.12 .32 -1.12 .22M-.84 .16C-.76 .22 -.68 .18 -.68 .12', '#8DBDAE', 1.5)
      + w.drops([[-1.2, .8, .04], [-1.52, .54, .04], [-1.02, .84, .03], [-1.62, .3, .04], [-1.46, .72, .03]]);
  },
  lap(x, s) {
    const w = at(x, s); return w.body('M-1.9 0C-1.2 0 -.6 -.04 -.34 .26C-.24 .46 -.34 .6 -.62 .46C-.6 .78 -.24 .94 .1 .9C.6 .84 1.2 .1 3.2 0', SEA)
      + w.line('M-.7 .02C-.24 .08 .02 .3 0 .58M-.3 0C.1 .1 .26 .32 .22 .6', LIGHT, 2.2) + w.line('M.46 .62C.74 .44 1 .28 1.42 .13', LIGHT, 2)
      + w.foam([[.06, .92, .07], [-.12, .92, .1], [-.3, .84, .12], [-.48, .7, .13], [-.6, .52, .12], [-.66, .36, .09]])
      + w.foam([[-1.66, 0, .09], [-1.46, .07, .15], [-1.24, .03, .11], [-1.06, .1, .17], [-.84, .06, .13], [-.68, 0, .09]]);
  }
};
DRAW.shore = DRAW.dump;
DRAW.big = (x, s) => { const w = at(x, s); return DRAW.roll(x, s) + w.foam([[-.5, .5, .15], [-.62, .34, .17], [-.76, .2, .19], [-.98, .12, .2], [-1.22, .06, .16], [-1.42, .0, .1], [-.86, .44, .11], [-1.06, .36, .1]]) + w.line('M-.8 .3C-.72 .38 -.6 .34 -.6 .24M-1.08 .2C-1 .28 -.88 .24 -.88 .14', '#8DBDAE', 1.5) + w.drops([[-1.24, .34, .03], [-1.02, .56, .03], [-.86, .66, .03]]); };
/* windblown peaks: sharp, leaning and capped with white */
const peak = (x, s, y, fill) => { const w = at(x, s, y); return w.body('M-1.7 -.06C-.9 0 -.42 .2 -.24 1C.14 .62 .7 .06 1.7 -.06', fill) + w.line('M.06 .56C.3 .36 .56 .2 .9 .08', LIGHT, 1.8) + w.foam([[-.24, 1, .1], [-.32, .84, .14], [-.42, .66, .15], [-.54, .48, .13], [-.66, .34, .09], [-.24, .72, .1]]) + w.line('M-.12 1.04C.06 1.1 .24 1.06 .4 .96', FOAM, 2); };

/* the sky goes with the weather: two bands of paint that melt together through printed dots, a ringed sun, cut-out clouds */
const SKIES = { clear: ['#4FA596', '#8CCBB6', '#F5E2B0'], low: ['#C2522F', '#EA8F4C', '#F9C876'], cloud: ['#7F9C8F', '#ABBDA6', '#DEDCBE'], rain: ['#516B62', '#768D80', '#A5B09B'] };
let glow = SKIES.low[2];
function sky(m, sx) {
  const [a, c, e] = SKIES[m] || SKIES.clear, sun = m === 'clear' || m === 'low', sy = m === 'low' ? 56 : 30, dot = (id, r, f) => `<pattern id="${id}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="2.5" cy="2.5" r="${r}" fill="${f}"/></pattern>`, strip = (y, f) => [3, 2.3, 1.6, 1].map((r, i) => `<rect y="${n(y + 4.6 * i)}" width="${W}" height="4.7" fill="url(#w${m}${f}${i})"/>`).join('');
  const puffs = (x, y, k, lt, dk) => { const p = [[0, 0, 11], [13, -7, 14], [30, -9, 17], [47, -3, 13], [60, 2, 9]]; return `<g transform="translate(${x} ${y}) scale(${k})"><g fill="${dk}">${p.map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="${q[2]}"/>`).join('')}<rect x="-8" y="0" width="74" height="11" rx="5.5"/></g><g fill="${lt}">${p.map(q => `<circle cx="${q[0] - 1.5}" cy="${q[1] - 2}" r="${q[2] - 2.4}"/>`).join('')}</g></g>`; };
  const beams = sun ? `<g fill="url(#w${m}r)">${Array.from({ length: 14 }, (_, i) => { const t = i / 14 * 6.2832 + .12, q = .105; return `<path d="M${n(sx + 22 * Math.cos(t))} ${n(sy + 22 * Math.sin(t))}L${n(sx + 260 * Math.cos(t - q))} ${n(sy + 260 * Math.sin(t - q))}L${n(sx + 260 * Math.cos(t + q))} ${n(sy + 260 * Math.sin(t + q))}Z"/>`; }).join('')}</g>` : '';
  glow = m === 'low' ? '#FBE3A6' : e;
  return `<defs>${[3, 2.3, 1.6, 1].map((r, i) => dot(`w${m}a${i}`, r, a) + dot(`w${m}b${i}`, r, c)).join('')}${dot(`w${m}r`, 1.45, m === 'low' ? '#F9C876' : '#C9E6C9')}</defs><rect width="${W}" height="${H}" fill="${e}"/><rect width="${W}" height="66" fill="${c}"/><rect width="${W}" height="30" fill="${a}"/>${beams}${strip(30, 'a')}${strip(66, 'b')}`
    + (sun ? `<circle cx="${sx}" cy="${sy}" r="19" fill="#E2703A"/><circle cx="${sx}" cy="${sy}" r="14.5" fill="#F2B632"/><circle cx="${sx}" cy="${sy}" r="10" fill="#FBE3A6"/>` : '')
    + (m === 'clear' ? puffs(sx > 170 ? 26 : 236, 40, .62, '#FFF4DA', '#CFE3C9') : m === 'low' ? puffs(sx > 170 ? 40 : 230, 62, .7, '#FBD9A4', '#E58A4E') : puffs(26, 36, .9, m === 'rain' ? '#93A396' : '#EDEAD0', m === 'rain' ? '#5E776D' : '#B9C5AB') + puffs(118, 26, 1.05, m === 'rain' ? '#889A8D' : '#E4E3C8', m === 'rain' ? '#566F65' : '#AEBCA2') + puffs(238, 38, 1, m === 'rain' ? '#93A396' : '#EDEAD0', m === 'rain' ? '#5E776D' : '#B9C5AB'))
    + `<path d="M${W + 4} ${Y}V66C318 64 306 67 296 74C288 80 272 84 262 ${Y}Z" fill="${m === 'rain' ? '#6A7A6C' : m === 'cloud' ? '#A08A6B' : '#C9753F'}" stroke="${INK}" stroke-opacity=".55" stroke-width="1.4"/><path d="M${W + 4} 70V63C318 61 306 64 296 72C310 72 326 69 ${W + 4} 70Z" fill="${m === 'rain' ? '#4F6457' : '#6F8747'}"/>`
    + (m === 'rain' ? `<g stroke="${FOAM}" stroke-width="1.5" stroke-linecap="round" stroke-opacity=".7">${Array.from({ length: 26 }, (_, i) => `<path d="M${(i * 53) % 336 + 4} ${(i * 31) % 66 + 4}l-3 10"/>`).join('')}</g>` : '');
}
/* life on the bottom */
const weed = (x, y, k) => `<g fill="none" stroke-linecap="round"><path d="M${x} ${y}q-3 -5 0 -${9 * k}M${x + 4} ${y}q4 -5 1 -${12 * k}M${x + 8} ${y}q-1 -4 3 -${8 * k}" stroke="${INK}" stroke-width="4.4"/><path d="M${x} ${y}q-3 -5 0 -${9 * k}M${x + 4} ${y}q4 -5 1 -${12 * k}M${x + 8} ${y}q-1 -4 3 -${8 * k}" stroke="#8DA64F" stroke-width="2"/></g>`;
const fish = (x, y, k = 1) => `<path transform="translate(${x} ${y}) scale(${k})" d="M-8 0C-4 -5 3 -4.5 6 -.8L11 -4V4L6 .8C3 4.500 -4 5 -8 0Z" fill="#F2B632" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`;

export function wavePic(b, face, weather) {
  const k = b.kind, onSand = ['shore', 'lap', 'surge', 'flat'].includes(k), s = k === 'big' ? cap(44 + face * 9, 58, 70) : k === 'lap' ? 30 : cap(22 + face * 21, 32, 58);
  const x = k === 'lap' ? 100 : k === 'shore' ? 74 + s * .72 : cap(118 + b.pos * 150, 52 + 1.7 * s, k === 'big' ? 236 : W - 1.6 * s), out = []; let over = '';
  const b0 = Math.max(101, x - 1.7 * s), bank = onSand || k === 'chop' || k === 'storm' ? '' : `L${n(b0)} 116C${n(b0 + (x - b0) * .45)} 116 ${n(b0 + (x - b0) * .5)} 105 ${n(x)} 105S${n(x + 1.1 * s)} 118 ${n(x + 1.7 * s)} 118`;   // the sandbank that trips it up
  const sea = `<path d="M40 ${Y}H${W + 4}V${H + 4}H40Z" fill="${SEA}"/><path d="M40 ${Y + 13}C110 ${Y + 9} 150 ${Y + 17} 220 ${Y + 12}S310 ${Y + 15} ${W + 4} ${Y + 11}V${H + 4}H40Z" fill="${DEEP}"/>`;
  const top = `<path d="M44 ${Y}H${W + 4}" stroke="${INK}" stroke-width="2.2"/>`;
  const sand = `<path d="M-4 60C14 62 26 74 46 ${Y + 1}C62 ${Y + 13} 78 114 100 116${bank}L${W + 4} 121V${H + 6}H-4Z" fill="${SAND}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><g fill="#B98B4E"><circle cx="9" cy="75" r="1.2"/><circle cx="20" cy="86" r="1.2"/><circle cx="31" cy="99" r="1.2"/><circle cx="12" cy="104" r="1.2"/><circle cx="52" cy="112" r="1.2"/></g>`;
  const ripple = (px, py, c = LIGHT) => `<path d="M${px} ${py}q5 -4 10 0t10 0" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round"/>`;
  if (k === 'flat') out.push(ripple(96, Y + 7), ripple(150, Y + 8), ripple(214, Y + 6), ripple(276, Y + 8), wash(54, .72), `<g fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"><path d="M150 36q6 -7 11 0q5 -7 11 0M186 48q4 -5 8 0q4 -5 8 0"/></g>`);
  else if (k === 'surge') {
    out.push(swell(270, 16), `<path d="M6 57C20 54 40 60 64 64C120 72 170 86 236 88V96H40Z" fill="${SEA}"/><path d="M10 56C24 55 42 60 64 64C120 72 170 86 236 88" fill="none" stroke="${INK}" stroke-width="2.2"/><path d="M52 68C96 75 130 82 170 88M78 76C104 80 122 84 142 89" fill="none" stroke="${LIGHT}" stroke-width="2.2" stroke-linecap="round"/>`);
    over = at(22, 20, 57).foam([[-.6, .02, .12], [-.42, .1, .19], [-.14, .02, .17], [.14, .07, .22], [.46, -.06, .17], [.74, -.1, .13], [1, -.18, .09]]) + at(22, 20, 57).drops([[-.78, .34, .05], [-.4, .5, .05]]) + `<path d="M60 65C66 66 72 67 78 68M88 70.500C92 71.500 95 72 99 73" stroke="${FOAM}" stroke-width="3" stroke-linecap="round" fill="none"/>`;
  } else if (k === 'chop' || k === 'storm') {
    const g = k === 'storm' ? 1.75 : 1;
    for (const [px, q, dy, f] of k === 'storm' ? [[126, 27, -3, DEEP], [198, 31, -4, DEEP], [272, 29, -3, DEEP], [96, 20, 4, SEA], [162, 28, 5, SEA], [240, 34, 5, SEA], [318, 27, 4, SEA]] : [[112, 15, -2, DEEP], [170, 19, -2, DEEP], [214, 13, -2, DEEP], [288, 18, -2, DEEP], [84, 11, 3, SEA], [140, 21, 4, SEA], [192, 14, 4, SEA], [246, 23, 4, SEA], [316, 16, 4, SEA]]) out.push(peak(px, q * (k === 'storm' ? cap(.8 + face * .16, 1, 1.35) : cap(.75 + face * .3, .9, 1.25)), Y + dy, f));
    if (g > 1) out.push(`<g stroke="${FOAM}" stroke-width="1.8" stroke-linecap="round" opacity=".9"><path d="M88 30h26M150 22h34M226 14h28M282 26h30M196 40h16"/></g>`);
  } else {
    if (x + 3.9 * s < W + 40) out.push(swell(x + 4 * s, s * .42));
    if (k === 'big') out.push(bore(78, 24), bore(134, 32));
    else if (k === 'roll' && x - 2.1 * s > 74) out.push(bore(76, 21));
    if (x - 1.5 * s > 84 && k !== 'big' && !(k === 'roll' && x - 2.1 * s > 74)) out.push(DRAW[k](x, s), wash(66)); else out.push(DRAW[k](x, s));
  }
  const m = k === 'storm' && (weather === 'clear' || !weather) ? 'cloud' : weather || 'clear', bg = sky(m, k === 'flat' || onSand ? 246 : x > 190 ? 74 : 262), plants = k === 'chop' || k === 'storm' ? '' : weed(302, 121, 1) + weed(114, 117, .7), floor = k === 'chop' || k === 'storm' ? '' : fish(onSand ? 214 : cap(x + 1.7 * s, 170, 248), k === 'big' ? 100 : 106) + fish(onSand ? 236 : cap(x + 1.7 * s, 170, 248) + 22, k === 'big' ? 104 : 111, .72);
  return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${bg}${sea}${top}<g class="swl">${out.join('').replace(/@glow/g, glow)}</g>${sand}${plants}<g class="swim">${floor}</g>${over}</svg>`;
}

/* The big picture for phones that can't do 3D: same poster, drawn flat. To scale: g pixels to the metre, and the person is 1.7 m. */
const surfer = (x, y, h) => {
  const q = (t, f) => `<path d="${t}" fill="${f}" vector-effect="non-scaling-stroke"/>`, skin = '#D98F62';
  return `<g transform="translate(${n(x)} ${n(y)}) scale(${(h / 100).toFixed(3)})" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">`
    + q('M-9 -34L-8.500 -3Q-8.500 0 -5.500 0L-3 0Q-1 0 -1.300 -3L-.8 -34Z', skin) + q('M9 -34L8.500 -3Q8.500 0 5.500 0L3 0Q1 0 1.300 -3L.8 -34Z', skin)
    + q('M17 -64L25 -56L21.500 -52L14 -60Z', skin) + q('M-3.500 -85L-4 -77L4 -77L3.500 -85Z', skin)
    + q('M-13 -76Q0 -82 13 -76L15 -62L12.500 -52L13 -32Q6 -29 1 -32L0 -38L-1 -32Q-6 -29 -13 -32L-12.500 -52L-15 -62Z', '#1E7C8C')
    + q('M10.500 -76.500L20.500 -66L16 -60L10.500 -66Z', '#1E7C8C') + q('M-20 -72L-22.500 -80L-12 -93L-8.500 -89.500L-17 -79L-16.500 -71Z', skin) + q('M-10.500 -77L-21.500 -73L-19 -65.500L-10.500 -67Z', '#1E7C8C')
    + `<path d="M-9 -70Q0 -66 9 -70" fill="none" stroke="#E2703A" stroke-width="3" vector-effect="non-scaling-stroke"/>`
    + q('M-9.500 -89C-10.500 -99 -4 -102.500 1 -102C8 -101.500 11 -96 9.500 -88C8 -82.500 4 -81.500 0 -81.500C-5 -81.500 -8.500 -83.500 -9.500 -89Z', '#7A4422') + `<path d="M-6 -92C-5 -97 -1 -99 3 -98.500" fill="none" stroke="#A8673A" stroke-width="3" vector-effect="non-scaling-stroke"/>`
    + `<g transform="rotate(-4 26 0)">` + q('M18 -3C14.500 -20 14.500 -45 22 -58Q26 -62.500 30 -58C37.500 -45 37.500 -20 34 -3Q26 1.500 18 -3Z', '#F2683C') + q('M16.300 -38C17 -46 19 -53 22 -58Q26 -62.500 30 -58C33 -53 35 -46 35.700 -38Q26 -33 16.300 -38Z', '#23A094') + `<path d="M17 -12Q26 -8 35 -12" fill="none" stroke-width="2.4" vector-effect="non-scaling-stroke"/></g></g>`;
};
export function heroPic(b, face, m, label) {
  const [a, c, e] = SKIES[m] || SKIES.clear, sunny = m === 'clear' || m === 'low', hz = 236, base = 308, F = Math.max(.12, face), g = Math.min(66, 150 / Math.max(F, 1.7)), Hh = F * g, k = b.kind, sx = m === 'low' ? 262 : 214, sy = m === 'low' ? 186 : 34;
  const dots = (id, r, f) => `<pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="3" cy="3" r="${r}" fill="${f}"/></pattern>`, melt = (y, id) => [3.700, 3, 2.300, 1.600, 1].map((r, i) => `<rect y="${n(y + 6 * i)}" width="412" height="6.200" fill="url(#h${id}${i})"/>`).join('');
  const beams = sunny ? `<g fill="url(#hr)">${Array.from({ length: 16 }, (_, i) => { const t = i / 16 * 6.2832 + .1, q = .095, z = [60, 460], pt = (r, w) => n(sx + r * Math.cos(w)) + ' ' + n(sy + r * Math.sin(w)); return `<path d="M${pt(z[0], t - q)}L${pt(z[1], t - q)}L${pt(z[1], t + q)}L${pt(z[0], t + q)}Z"/>`; }).join('')}</g>` : '';
  const puff = (x, y, z, lt, dk) => { const P = [[-26, 2, 12], [0, 0, 16], [20, -11, 21], [46, -15, 26], [74, -6, 20], [94, 2, 13]]; return `<g transform="translate(${x} ${y}) scale(${z})"><g fill="${dk}">${P.map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="${q[2]}"/>`).join('')}<rect x="-38" y="2" width="145" height="13" rx="6.500"/></g><g fill="${lt}">${P.map(q => `<circle cx="${q[0] - 2.500}" cy="${q[1] - 3.500}" r="${q[2] - 3.600}"/>`).join('')}</g></g>`; };
  const [lt, dk] = m === 'low' ? ['#FBD9A4', '#E58A4E'] : m === 'rain' ? ['#93A396', '#5E776D'] : m === 'cloud' ? ['#EDEAD0', '#B9C5AB'] : ['#FFF4DA', '#CFE3C9'];
  const clouds = sunny ? puff(300, 206, .72, lt, dk) + puff(120, 214, .5, lt, dk) : puff(60, 150, 1.5, lt, dk) + puff(230, 170, 1.7, dk, dk) + puff(300, 196, 1.4, lt, dk) + puff(120, 206, 1.3, lt, dk);
  const dash = (x, y, w, f) => `<path d="M${x} ${y}c${n(w * .3)} -2.500 ${n(w * .7)} -2.500 ${w} 0c${n(-w * .3)} 2 ${n(-w * .7)} 2 ${-w} 0z" fill="${f}"/>`, sea2 = Array.from({ length: 30 }, (_, i) => dash((i * 97) % 400 - 10, hz + 7 + (i * 37) % 60, 18 + (i * 13) % 44, ['#4FB8A6', '#8FD6C4', '#15574F'][i % 3])).join('');
  let wave = '';
  if (k === 'chop' || k === 'storm') wave = [[150, .8, -6], [235, 1, -4], [330, .9, -6], [195, .85, 3], [290, 1.05, 4], [385, .9, 3]].map(([x, z, d], i) => peak(x, Math.max(13, Hh * z), base + d, i < 3 ? DEEP : SEA)).join('');
  else if (F > .16) { const z = Math.max(1, Hh / 62), u = Hh / z, d = DRAW[k] ? k : 'roll', x = cap(300 - 1.1 * Hh, 172, 262); wave = `<g transform="translate(${n(x - x * z)} ${n(base - Y * z)}) scale(${n(z)})">${DRAW[d](x, u)}</g>`; }
  const shore = `<path d="M-6 318C40 306 92 306 134 320C170 332 206 344 236 384H-6Z" fill="#8FD6C4"/><path d="M-6 322C36 310 84 311 122 325C156 337 186 350 208 384H-6Z" fill="${FOAM}" stroke="${INK}" stroke-width="2.200"/><path d="M-6 330C34 318 78 320 112 333C142 345 166 358 182 384H-6Z" fill="${SAND}"/>`;
  return `<svg viewBox="0 0 412 376" preserveAspectRatio="xMidYMax slice" role="img" aria-label="${label}"><defs>${[3.700, 3, 2.300, 1.600, 1].map((r, i) => dots('ha' + i, r, a) + dots('hb' + i, r, c)).join('')}${dots('hr', 1.900, m === 'low' ? '#F9C876' : '#C9E6C9')}</defs>
    <rect y="-200" width="412" height="600" fill="${e}"/><rect y="-200" width="412" height="378" fill="${c}"/><rect y="-200" width="412" height="296" fill="${a}"/>${beams}${melt(96, 'a')}${melt(178, 'b')}
    ${sunny ? `<circle cx="${sx}" cy="${sy}" r="56" fill="#E2703A"/><circle cx="${sx}" cy="${sy}" r="43" fill="#F2B632"/><circle cx="${sx}" cy="${sy}" r="30" fill="#FBE3A6"/>` : ''}${clouds}
    <path d="M418 ${hz}V206C392 202 368 205 346 214C328 221 318 229 300 ${hz}Z" fill="${m === 'rain' ? '#7A6E5C' : '#D07C45'}" stroke="${INK}" stroke-width="1.800"/><path d="M340 225c26-9 50-9 78-6M352 231c22-5 44-5 66-4" stroke="${m === 'rain' ? '#5F574A' : '#A9552C'}" stroke-width="2.500" fill="none"/><path d="M418 212V196C398 191 372 194 346 208C334 214 336 219 346 216C366 208 392 206 418 212Z" fill="${m === 'rain' ? '#4F6457' : '#6F8747'}" stroke="${INK}" stroke-width="1.800"/>
    <rect y="${hz}" width="412" height="160" fill="#2A857B"/><path d="M0 ${hz}H412" stroke="${INK}" stroke-width="1.800"/>${sea2}
    <g class="roll" style="transform-origin:220px ${base}px;animation-duration:7s"><path d="M-6 ${base}H418" stroke="${INK}" stroke-width="2.200" fill="none"/><rect x="-6" y="${base}" width="424" height="90" fill="${SEA}"/>${wave}</g><path d="M-6 332C90 322 210 344 418 330V390H-6Z" fill="${DEEP}"/>${dash(250, 322, 60, LIGHT)}${dash(330, 344, 50, LIGHT)}${dash(212, 350, 44, LIGHT)}
    ${shore}${surfer(74, 352, 1.7 * g)}
    ${m === 'rain' ? `<g stroke="${FOAM}" stroke-width="1.800" stroke-linecap="round" stroke-opacity=".7">${Array.from({ length: 44 }, (_, i) => `<path d="M${(i * 61) % 410} ${(i * 47) % 300}l-4 15"/>`).join('')}</g>` : ''}</svg>`;
}
