// Greetings. The hello changes with the time of day, and the message matches the real forecast.
const HELLO = {
  any: ['Hello {n}.', 'Hey {n}.', 'Hi {n}.', 'G’day {n}.', 'Welcome back, {n}.', 'Good to see you, {n}.', 'There you are, {n}.', 'Ahoy, {n}.', 'Howdy, {n}.', 'Look who it is. Hi {n}.', 'Hello again, {n}.', 'Nice timing, {n}.'],
  early: ['You’re up early, {n}.', 'Morning, {n}. The birds aren’t even up.', 'Beat the crowd, {n}.'],
  morning: ['Good morning, {n}.', 'Morning, {n}.', 'Rise and shine, {n}.'],
  arvo: ['Good afternoon, {n}.', 'Afternoon, {n}.', 'How’s the arvo, {n}?'],
  evening: ['Good evening, {n}.', 'Evening, {n}.', 'Planning ahead, {n}?']
};
/* {b} beach, {t} best time, {r} rating, {d} next good day, {dr} its rating */
const LINES = {
  first: ['Welcome to SurfNod. Tap a day to see its surf, slide along the little boards to change the time, and tap the beach name to go somewhere else.'],
  danger: ['It’s rough at {b} today. Stay dry and stay off the rocks.', 'Not a day for the water at {b}.', 'The ocean’s in a mood today. Leave it be.', 'Too wild at {b} today. Watch it from the car park.', 'Best spot today is the couch.'],
  warn: ['BOM has a surf warning out. Read it before you go anywhere near the water.', 'There’s a BOM surf warning today. Check that first.', 'Heads up, BOM has a surf warning out for {s}.'],
  croc: ['Crocs can be in the water at {b}. Only get in where the signs say it’s safe.', 'It’s croc country at {b}. Look, don’t paddle, unless it’s a marked safe spot.', 'Check the croc signs at {b} before anything else.'],
  great: ['{b} looks cracking today. Best from {t}.', 'Today’s a {r} at {b}. Get in from {t}.', 'Wax up. {b} is firing from {t}.', 'This is the one. {b}, {t}.', 'Drop everything. {b} is a {r} from {t}.', 'Today could be special. Aim for {t}.'],
  good: ['{b} looks good today. Best from {t}.', 'Worth a paddle today. Go from {t}.', 'Some fun ones at {b} from {t}.', 'A solid {r} at {b}. Best from {t}.', 'Grab your board. {t} is the pick.'],
  okay: ['{b} is okay today. Your best shot is {t}.', 'Not perfect, but {t} could be fun.', 'A so-so day. Try {t}.', 'You’ll find a few at {b} from {t}.', 'It’s a {r} today. Go for a splash from {t}.'],
  poor: ['Not much doing at {b} today.', 'Pretty average at {b} today.', 'The surf’s having a day off.', 'Slim pickings today. Good day for a swim or a fish.', 'It’s only a {r} at {b} today.'],
  later: ['It’s getting too dark for today.', 'That’s today done.', 'Too close to dark now.'],
  next: ['{d} looks better, at {dr}.', 'Hang in there. {d} is a {dr}.', 'Save your arms for {d}. It’s a {dr}.', 'Circle {d}. It’s looking like a {dr}.']
};
export const cleanName = s => {
  const t = Array.from(String(s || '').normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069<>]/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, 20).join('').trim();
  return t && t === t.toLowerCase() ? t[0].toUpperCase() + t.slice(1) : t;
};
const pick = (list, last, rnd) => { const l = list.filter(x => x !== last); return (l.length ? l : list)[Math.floor(rnd() * (l.length || list.length))]; };
/* o: name, hour, first, beach, span, rating, state ('great'...'later'), next: { day, rating }, last: [hello, line] */
export function greet(o, rnd = Math.random) {
  const part = o.hour < 6 ? 'early' : o.hour < 12 ? 'morning' : o.hour < 17 ? 'arvo' : 'evening', last = o.last || [];
  const hello = o.first ? HELLO.any[0] : pick(rnd() < .4 ? HELLO[part] : HELLO.any, last[0], rnd);
  let line = o.first ? LINES.first[0] : o.state ? pick(LINES[o.state], last[1], rnd) : '', extra = '';
  if (!o.first && o.next && ['danger', 'poor', 'later'].includes(o.state)) extra = ' ' + pick(LINES.next, last[2], rnd);
  const fill = s => s.replace(/\{(\w+)\}/g, (_, k) => ({ n: o.name, s: o.st || 'this state', b: o.beach, t: o.span, r: o.rating, d: o.next && o.next.day, dr: o.next && o.next.rating })[k]);
  // no name given: drop it neatly
  const hi = o.name ? fill(hello) : hello.replace(/,? \{n\}/, '');
  return { hi, line: fill(line + extra).replace(/([.!?] )([a-z])/g, (_, a, b) => a + b.toUpperCase()), used: [hello, line, extra.trim()] };
}
export const count = Object.values(HELLO).flat().length * Object.values(LINES).flat().length;
export { HELLO, LINES };
