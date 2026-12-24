// Current BOM warnings that matter on the coast, from BOM's public RSS feeds (free for non-commercial use,
// must link straight to BOM: https://www.bom.gov.au/rss/). One feed for each state.
const FEEDS = { NSW: "IDZ00054.warnings_nsw", VIC: "IDZ00059.warnings_vic", QLD: "IDZ00056.warnings_qld", SA: "IDZ00057.warnings_sa", WA: "IDZ00060.warnings_wa", TAS: "IDZ00058.warnings_tas", NT: "IDZ00055.warnings_nt" };
export const hasFeed = st => Object.hasOwn(FEEDS, st);
/* Off unless BOM says yes. In December 2026 BOM's website refused this app's server ("automated access request"), and its
   free FTP files may not be passed on to other people. So the app links to BOM instead of showing its warnings.
   If BOM gives permission, set BOM_FEED to "on" in Netlify's environment variables. */
export const feedOn = () => process.env.BOM_FEED === "on";
const text = s => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
const WIDE = /(new south wales|victoria|queensland|south australia|western australia|tasmania|northern territory)$/i;   // the whole state
export function parseWarnings(xml) {
  const out = [];
  for (const [, item] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const get = k => text((item.match(new RegExp(`<${k}[^>]*>([\\s\\S]*?)</${k}>`)) || [, ""])[1]);
    const raw = get("title"), title = raw.replace(/^\d{2}\/\d{2}:\d{2}\s+[A-Z]+\s+/, "").replace(/\.$/, ""), link = get("link");
    if (/cancel/i.test(raw)) continue;
    const surf = /hazardous surf|damaging surf/i.test(title);
    if (!surf && !/tsunami|coastal hazard|severe weather|severe thunderstorm|tropical cyclone/i.test(title)) continue;
    if (!/^https?:\/\/([a-z]+\.)?bom\.gov\.au\//.test(link)) continue;
    out.push({ title: title.slice(0, 300), wide: WIDE.test(title) || /tsunami/i.test(title), url: link.replace(/^https?:\/\/reg\.bom\.gov\.au/, "https://www.bom.gov.au").replace(/^http:/, "https:"), issued: new Date(get("pubDate")).getTime() || null, surf });
  }
  return out.sort((a, b) => b.surf - a.surf).slice(0, 12);
}
export async function currentWarnings(st, f = fetch) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 8000);
  try {
    const r = await f(`https://www.bom.gov.au/fwo/${FEEDS[st]}.xml`, { signal: c.signal, headers: { "user-agent": "SurfNod/3 (+https://github.com/ClarrieO5/tura-surf)", accept: "application/rss+xml, text/xml" } });
    const xml = await r.text();
    if (!r.ok || !/<rss/.test(xml)) throw new Error(`BOM feed HTTP ${r.status}: ${text(xml.replace(/<(script|style)[\s\S]*?<\/\1>|<[^>]*>/gi, " ")).slice(0, 220)}`);
    return parseWarnings(xml);
  } finally { clearTimeout(t); }
}
