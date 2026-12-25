// The coast around you, drawn from the same map the app uses to work out beaches, with a score on each one.
import { loadCoast } from './coast.js';
import { esc, tier } from './model.js';
const $ = id => document.getElementById(id);
let turn = 0;
/* rows: { spot, rating }, me: id of the beach being shown */
export async function drawMap(rows, me) {
  const box = $('map'), my = ++turn; if (!rows.length || !box.clientWidth) return;
  let rings; try { rings = await loadCoast(); } catch (e) { box.hidden = true; return; }
  if (my !== turn) return; box.hidden = false;
  const W = box.clientWidth, H = box.clientHeight, la = rows.map(r => r.spot.lat), lo = rows.map(r => r.spot.lon), cy = (Math.min(...la) + Math.max(...la)) / 2, kx = Math.cos(cy * Math.PI / 180);
  const face = rows.reduce((v, r) => [v[0] + Math.sin(r.spot.face * Math.PI / 180), v[1] + Math.cos(r.spot.face * Math.PI / 180)], [0, 0]), fx = face[0] / rows.length, fy = face[1] / rows.length;   // which way the sea is
  const spanX = Math.max(.02, (Math.max(...lo) - Math.min(...lo)) * kx), spanY = Math.max(.02, Math.max(...la) - Math.min(...la)), S = Math.min((W - 150 * Math.abs(fx) - 60) / spanX, (H - 60 - 70 * Math.abs(fy)) / spanY, 3600);
  const cx = (Math.min(...lo) + Math.max(...lo)) / 2, X = l => W / 2 - fx * W * .16 + (l - cx) * kx * S, Y = l => H / 2 + fy * H * .10 - (l - cy) * S;
  const c = $('mapc'), dpr = Math.min(2, devicePixelRatio || 1); c.width = W * dpr; c.height = H * dpr; const g = c.getContext('2d'); g.scale(dpr, dpr);
  const sea = g.createLinearGradient(0, 0, W, H); sea.addColorStop(0, '#0B2C39'); sea.addColorStop(1, '#071B25'); g.fillStyle = sea; g.fillRect(0, 0, W, H);
  const path = new Path2D();
  for (const r of rings) {   // points well off the screen are thinned out, so this stays quick
    let near = false; for (let i = 0; i < r.length; i += 40) { const x = X(r[i]), y = Y(r[i + 1]); if (x > -W * 2 && x < W * 3 && y > -H * 2 && y < H * 3) { near = true; break; } } if (!near && r.length < 4000) continue;
    let first = true, skipped = 0; for (let i = 0; i < r.length; i += 2) { const x = X(r[i]), y = Y(r[i + 1]), off = x < -W || x > 2 * W || y < -H || y > 2 * H; if (off && ++skipped % 25) continue; first ? path.moveTo(x, y) : path.lineTo(x, y); first = false; } path.closePath();
  }
  g.lineJoin = 'round'; for (const [w, a] of [[34, .10], [20, .14], [9, .22]]) { g.strokeStyle = `rgba(78,178,184,${a})`; g.lineWidth = w; g.stroke(path); }   // shallows
  g.fillStyle = '#1C2F2C'; g.fill(path); g.strokeStyle = '#CDB48F'; g.lineWidth = 2; g.stroke(path);
  /* labels sit over the water beside their beach, wherever there is room */
  const done = [], pins = $('pins'), order = [...rows].sort((a, b) => (b.spot.id === me) - (a.spot.id === me) || b.rating - a.rating); pins.innerHTML = '';
  const lines = [], dot = r => { const me1 = r.spot.id === me; g.fillStyle = me1 ? '#FFB489' : '#F4EFE6'; g.beginPath(); g.arc(X(r.spot.lon), Y(r.spot.lat), me1 ? 6.5 : 4.5, 0, 7); g.fill(); g.strokeStyle = '#06161F'; g.lineWidth = 2; g.stroke(); };
  const label = r => { const el = document.createElement('button'); el.className = `pin t${tier(r.rating)}${r.spot.id === me ? ' me' : ''}`; el.dataset.beach = r.spot.id; el.innerHTML = `<b>${r.rating.toFixed(1)}</b>${esc(r.spot.name)}`; pins.append(el); return el; };
  if (Math.abs(fx) > .5) {   // one column out to sea, top to bottom in the same order as the beaches
    const list = [...rows].sort((p, q) => q.spot.lat - p.spot.lat).map(r => ({ r, el: label(r), y: Y(r.spot.lat) })), step = Math.min(38, (H - 16) / list.length), wide = Math.max(...list.map(q => q.el.offsetWidth)), xs = rows.map(r => X(r.spot.lon));
    for (let k = 0; k < 60; k++) { for (const q of list) q.y = Math.min(H - 10 - step / 2, Math.max(10 + step / 2, q.y)); for (let i = 1; i < list.length; i++) { const over = step - (list[i].y - list[i - 1].y); if (over > 0) { list[i - 1].y -= over / 2; list[i].y += over / 2; } } }
    for (const q of list) {
      const x = X(q.r.spot.lon), y = Y(q.r.spot.lat), col = fx > 0 ? Math.min(W - wide - 10, Math.max(...xs) + 38) : Math.max(wide + 10, Math.min(...xs) - 38);
      q.el.style.left = (fx > 0 ? col : col - q.el.offsetWidth) + 'px'; q.el.style.top = q.y - q.el.offsetHeight / 2 + 'px'; lines.push([x, y, col, q.y]);
    }
  } else for (const r of order) {
    const x = X(r.spot.lon), y = Y(r.spot.lat), el = label(r);
    const w = el.offsetWidth, h = el.offsetHeight; let best = null;
    for (const d of [16, 40, 70, 104, 140]) for (let a = 0; a < 360; a += 30) {
      const s = Math.sin(a * Math.PI / 180), q = Math.cos(a * Math.PI / 180), bx = x + s * d + (s > .3 ? 0 : s < -.3 ? -w : -w / 2), by = y - q * d - h / 2; if (bx < 6 || by < 6 || bx + w > W - 6 || by + h > H - 6) continue;
      const hit = done.some(o => bx < o.x + o.w + 5 && o.x < bx + w + 5 && by < o.y + o.h + 5 && o.y < by + h + 5) || order.some(o => { const px = X(o.spot.lon), py = Y(o.spot.lat); return px > bx - 5 && px < bx + w + 5 && py > by - 5 && py < by + h + 5; }); if (hit) continue;
      const v = d + 46 * (1 - (s * fx + q * fy)); if (!best || v < best.v) best = { v, bx, by, s };
    }
    if (!best) { el.remove(); }
    else {
      el.style.left = best.bx + 'px'; el.style.top = best.by + 'px'; done.push({ x: best.bx, y: best.by, w, h });
      lines.push([x, y, Math.max(best.bx, Math.min(best.bx + w, x)), best.by + h / 2]);
    }
  }
  g.strokeStyle = 'rgba(244,239,230,.5)'; g.lineWidth = 1.5; for (const [x, y, u, v] of lines) { g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke(); }
  order.reverse().forEach(dot);
}
