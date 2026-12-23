// Current BOM warnings that matter for this coast, from BOM's public RSS feed (free for non-commercial use,
// must link straight to BOM: https://www.bom.gov.au/rss/).
const FEED = "https://www.bom.gov.au/fwo/IDZ00054.warnings_nsw.xml";
const text = s => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
const here = t => /\bsouth coast\b|new south wales$/i.test(t);
export function parseWarnings(xml) {
  const out = [];
  for (const [, item] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const get = k => text((item.match(new RegExp(`<${k}[^>]*>([\\s\\S]*?)</${k}>`)) || [, ""])[1]);
    const raw = get("title"), title = raw.replace(/^\d{2}\/\d{2}:\d{2}\s+[A-Z]+\s+/, "").replace(/\.$/, ""), link = get("link");
    if (/cancel/i.test(raw)) continue;
    const surf = /hazardous surf|damaging surf/i.test(title);
    if (!(surf || /tsunami/i.test(title) || (/coastal hazard|severe weather|severe thunderstorm/i.test(title) && here(title)))) continue;
    if (!/^https?:\/\/([a-z]+\.)?bom\.gov\.au\//.test(link)) continue;
    const kind = title.split(/ (?:for|\()/)[0];
    out.push({ title: (/\bsouth coast\b/i.test(title) ? kind + " for the South Coast" : title).slice(0, 120), url: link.replace(/^https?:\/\/reg\.bom\.gov\.au/, "https://www.bom.gov.au").replace(/^http:/, "https:"), issued: new Date(get("pubDate")).getTime() || null, surf });
  }
  return out.sort((a, b) => b.surf - a.surf).slice(0, 5);
}
export async function currentWarnings(f = fetch) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 8000);
  try {
    const r = await f(FEED, { signal: c.signal, headers: { "user-agent": "TuraSurf/2 (+https://github.com/ClarrieO5/tura-surf)", accept: "application/rss+xml, text/xml" } });
    const xml = r.ok ? await r.text() : "";
    if (!/<rss/.test(xml)) throw new Error("BOM feed HTTP " + r.status);
    return parseWarnings(xml);
  } finally { clearTimeout(t); }
}
