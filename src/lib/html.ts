// The server cleans procedure HTML (lead, 2026-12-18), and the reader also
// runs it with JavaScript off and a no-network content policy. This sanitiser
// is the third layer the lead asked for: anything active is removed before
// the HTML reaches the WebView, and before it is kept for offline reading.
//
// It keeps an allow-list (tags, and a few attributes per tag) rather than
// removing what is known to be bad, and repeats until nothing changes: a
// nested tag such as `<scr<iframe>ipt>` cannot rebuild a removed tag
// (review of 2026-12-18 showed the earlier one-pass version could).
const DROP_WITH_CONTENT = /<(script|style|iframe|object|embed|template|noscript|svg|math|form|textarea|select|title)\b[\s\S]*?<\/\1\s*>/gi;
const TAG = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^>]*)>/g;
const ATTR = /([^\s"'>\/=]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s"'>]+))?/g;

const TAGS = new Set([
  'p', 'br', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'strong', 'b', 'em', 'i', 'u', 's', 'small', 'sub', 'sup',
  'ul', 'ol', 'li', 'dl', 'dt', 'dd', 'blockquote', 'pre', 'code', 'span', 'div', 'figure', 'figcaption',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption', 'a', 'img',
]);
const ATTRS: Record<string, string[]> = {
  a: ['href', 'title'],
  img: ['src', 'alt', 'width', 'height'],
  ol: ['start'],
  td: ['colspan', 'rowspan'],
  th: ['colspan', 'rowspan', 'scope'],
};

function unquote(raw: string) {
  return raw.replace(/^["']|["']$/g, '');
}

// Links may go to a web page or a heading on the page; pictures may only be
// carried inside the document (the reader loads nothing from the network).
function safeUrl(name: string, raw: string) {
  const value = unquote(raw).replace(/[\s\u0000-\u001f]/g, '').toLowerCase();
  if (name === 'href') return value.startsWith('https://') || value.startsWith('#');
  return value.startsWith('data:image/png;') || value.startsWith('data:image/jpeg;');
}

function cleanTag(_match: string, closing: string, rawName: string, rawAttrs: string) {
  const name = rawName.toLowerCase();
  if (!TAGS.has(name)) return '';
  if (closing) return `</${name}>`;
  const kept: string[] = [];
  for (const [, rawAttr, rawValue] of rawAttrs.matchAll(ATTR)) {
    const attr = rawAttr.toLowerCase();
    if (!ATTRS[name]?.includes(attr) || rawValue === undefined) continue;
    if ((attr === 'href' || attr === 'src') && !safeUrl(attr, rawValue)) continue;
    kept.push(` ${attr}="${unquote(rawValue).replace(/"/g, '&quot;').replace(/</g, '&lt;')}"`);
  }
  return `<${name}${kept.join('')}>`;
}

function pass(html: string) {
  return html
    .replace(/<!--[\s\S]*?(-->|$)/g, '')
    .replace(DROP_WITH_CONTENT, '')
    .replace(TAG, cleanTag)
    // A "<" that does not open a kept tag is shown as text, never parsed.
    .replace(/<(?![a-z]|\/[a-z])/g, '&lt;');
}

export function sanitizeHtml(html: string): string {
  let current = html;
  for (let i = 0; i < 10; i++) {
    const next = pass(current);
    if (next === current) return next;
    current = next;
  }
  // Still changing after ten passes: hostile input; show it as plain text.
  return current.replace(/</g, '&lt;');
}

/**
 * What the reader does with a navigation. Only the document itself loads
 * (as about:blank). A web link the person tapped opens in the phone's
 * browser; nothing else is followed, so a page can never load or open
 * anything on its own. iOS says how a navigation started. Android always
 * reports "other" (react-native-webview docs), but with JavaScript off and
 * no meta tags left, only a tap can navigate there.
 */
export function readerNavigation(request: { url: string; navigationType?: string }, os: string): 'load' | 'open' | 'block' {
  if (request.url === 'about:blank') return 'load';
  const tapped = os !== 'ios' || request.navigationType === 'click';
  return tapped && request.url.toLowerCase().startsWith('https://') ? 'open' : 'block';
}

type ReaderLook = { fg: string; bg: string; soft: string; onSoft: string; line: string; rtl: boolean; lang: string };

/** Links are underlined in the text colour: amber on white is too pale to read. */
export function readerDocument(body: string, { fg, bg, soft, onSoft, line, rtl, lang }: ReaderLook) {
  return `<!DOCTYPE html><html lang="${lang.replace(/[^a-z-]/gi, '')}" dir="${rtl ? 'rtl' : 'ltr'}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">
<style>body{margin:0;padding:18px 18px 32px;font:16px/1.6 system-ui,sans-serif;color:${fg};background:${bg};word-wrap:break-word}
h1,h2,h3{line-height:1.25;font-weight:600}h1{font-size:20px}h2,h3{font-size:17px}a{color:${fg};text-decoration:underline}img{max-width:100%;height:auto;border-radius:12px}
ol{list-style:none;margin:0;padding:0;counter-reset:n}ol>li{counter-increment:n;position:relative;min-height:32px;padding-inline-start:44px;margin:0 0 14px}
ol>li::before{content:counter(n);position:absolute;inset-inline-start:0;top:0;width:32px;height:32px;border-radius:12px;background:${soft};color:${onSoft};text-align:center;line-height:32px;font-weight:600}
table{border-collapse:collapse;width:100%}th{text-align:start}td,th{border:1px solid ${line};padding:6px}</style>
</head><body>${sanitizeHtml(body)}</body></html>`;
}
