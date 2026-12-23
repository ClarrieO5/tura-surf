// "Put it on your phone": the pop-up guide for iPhone and Samsung.
// Samsung Internet wraps web apps in an old-style package that Google Play Protect stops with "Unsafe app blocked".
// No website can change that, and Chrome installs the same app cleanly, so on Android everything here goes through Chrome.
const $ = id => document.getElementById(id), ua = navigator.userAgent;
const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
const inApp = /FBA[NV]|FB_IAB|Instagram|Snapchat|musical_ly|TikTok|Line\/|; wv\)/i.test(ua);
const chrome = android && /Chrome\/\d/.test(ua) && !inApp && !/SamsungBrowser|EdgA|OPR|Firefox|DuckDuckGo|YaBrowser|UCBrowser|Vivaldi/.test(ua);
const safari = ios && !inApp && !/CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|GSA/.test(ua), newSafari = !safari || +(/Version\/(\d+)/.exec(ua) || [0, 26])[1] >= 26;
export const installed = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
const page = () => location.origin + location.pathname;
const chromeLink = () => `intent://${location.host}${location.pathname}?install#Intent;scheme=${location.protocol.slice(0, -1)};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent('https://play.google.com/store/apps/details?id=com.android.chrome')};end`;

const I = {
  chrome: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.6"/><path d="M12 8.400h8.300M8.900 13.800 4.700 6.800M15.100 13.800 11 20.900"/>',
  safari: '<circle cx="12" cy="12" r="9"/><path d="m15.800 8.200-2.200 5.400-5.400 2.200 2.200-5.400z" fill="currentColor"/>',
  dots: '<g fill="currentColor" stroke="none"><circle cx="12" cy="5" r="2.100"/><circle cx="12" cy="12" r="2.100"/><circle cx="12" cy="19" r="2.100"/></g>',
  more: '<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="2.100"/><circle cx="12" cy="12" r="2.100"/><circle cx="19" cy="12" r="2.100"/></g>',
  share: '<path d="M12 15V3.500M7.800 7.400 12 3.300l4.200 4.100M8 10.500H6.500v10h11v-10H16"/>',
  plus: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.300v7.400M8.300 12h7.400"/>',
  tick: '<path d="m5 12.600 4.700 4.700L19.500 7.400"/>'
};
const step = (icon, text, extra = '') => `<li><span class="ic"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[icon]}</svg></span><div><p>${text}</p>${extra}</div></li>`;
const copyBtn = '<button class="line" type="button" data-inst="copy">Copy the link</button>';

let ask = null, tell = () => { }, store = null, which = ios ? 'iphone' : 'samsung', done = () => { };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); if (chrome || !android) { ask = e; if ($('inst').open) draw(); } });   // never offer Samsung Internet's own install
addEventListener('appinstalled', () => { ask = null; store && store.set('inst', { n: 9, at: Date.now() }); if ($('inst').open) $('inst').close(); $('getApp').hidden = true; tell('Installed. Look for Tura Surf with your other apps.'); });

function draw() {
  for (const b of $('instPick').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.phone === which);
  const here = which === 'iphone' ? ios : android;
  $('instSteps').innerHTML = which === 'iphone' ? [
    step('safari', safari ? 'You’re in <b>Safari</b>. That’s the right place.' : 'Open this page in <b>Safari</b>.', safari ? '' : copyBtn),
    newSafari ? step('more', 'Tap the <b>three dots</b> beside the address, then <b>Share</b>. On older iPhones, Share is the square with an arrow.') : step('share', 'Tap <b>Share</b>, the square with an arrow.'),
    step('plus', 'Scroll down and tap <b>Add to Home Screen</b>.'),
    step('tick', newSafari ? 'Leave <b>Open as Web App</b> on, then tap <b>Add</b>.' : 'Tap <b>Add</b>.')
  ].join('') : ask && here ? step('tick', 'Tap the button, then tap <b>Install</b> when your phone asks.') : [
    step('chrome', chrome ? 'You’re in <b>Chrome</b>. That’s the right place.' : 'Open this page in <b>Chrome</b>.', chrome ? '' : here ? `<a class="btn" href="${chromeLink()}">Open in Chrome</a>` : copyBtn),
    step('dots', 'Tap the <b>three dots</b> at the top right.'),
    step('plus', 'Tap <b>Install and create shortcut</b>. Some phones say <b>Add to Home screen</b>.'),
    step('tick', 'Tap <b>Install</b>.')
  ].join('');
  $('instNow').hidden = !(ask && here && which === 'samsung');
  $('instNote').textContent = which === 'iphone' ? '' : 'Don’t install from Samsung Internet. It can bring up “Unsafe app blocked”, because it packs web apps the old way. Chrome doesn’t have that problem. These steps work on other Android phones too.';
  $('instNote').hidden = which === 'iphone';
}
export function openGuide(phone) { if (phone) which = phone; draw(); if (!$('inst').open) $('inst').showModal(); $('inst').scrollTop = 0; }
// Pops up once the welcome is out of the way. Said no? It waits two weeks, then asks one last time.
export function offerGuide() {
  if (installed() || $('inst').open) return; const s = store.get('inst') || { n: 0, at: 0 };
  if (s.n >= 2 || (s.n && Date.now() - s.at < 14 * 864e5)) return;
  openGuide();
}
export function setupInstall(o) {
  store = o.store; tell = o.say; done = o.onClose || done; $('getApp').hidden = installed();
  $('instPick').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { which = b.dataset.phone; draw(); } });
  $('instSteps').addEventListener('click', async e => {
    if (!e.target.closest('[data-inst=copy]')) return;
    try { await navigator.clipboard.writeText(page()); e.target.textContent = 'Link copied'; } catch (x) { e.target.textContent = page().replace(/^https?:\/\//, ''); }
  });
  $('instNow').addEventListener('click', async () => { const a = ask; if (!a) return; ask = null; try { await a.prompt(); await a.userChoice; } catch (x) { } if ($('inst').open) draw(); });
  $('instClose').addEventListener('click', () => $('inst').close()); $('instOpen').addEventListener('click', () => openGuide());
  $('inst').addEventListener('click', e => { if (e.target === $('inst')) $('inst').close(); });
  $('inst').addEventListener('close', () => { const s = store.get('inst') || { n: 0 }; store.set('inst', { n: s.n + 1, at: Date.now() }); done(); });
}
