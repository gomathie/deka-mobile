// The server cleans procedure HTML (lead, 2026-12-18), and the reader also
// runs it with JavaScript off and a no-network content policy. This sanitiser
// is the third layer the lead asked for: anything active is removed before
// the HTML reaches the WebView, and before it is kept for offline reading.
const DROP_WITH_CONTENT = /<(script|style|iframe|object|embed|template|noscript|svg|math|form)\b[\s\S]*?<\/\1\s*>/gi;
const DROP_TAG = /<\/?(script|style|iframe|object|embed|template|noscript|svg|math|form|input|button|link|meta|base|frame|frameset)\b[^>]*>/gi;
const EVENT_ATTR = /\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi;
const STYLE_ATTR = /\s+style\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi;
const URL_ATTR = /\s+(href|src|xlink:href|action|formaction|srcset)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi;

function safeUrl(raw: string) {
  const value = raw.replace(/^["']|["']$/g, '').replace(/[\s\u0000-\u001f]/g, '').toLowerCase();
  return value.startsWith('https://') || value.startsWith('#') || value.startsWith('data:image/png;') || value.startsWith('data:image/jpeg;');
}

export function sanitizeHtml(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(DROP_WITH_CONTENT, '')
    .replace(DROP_TAG, '')
    .replace(EVENT_ATTR, '')
    .replace(STYLE_ATTR, '')
    .replace(URL_ATTR, (match, _name: string, value: string) => (safeUrl(value) ? match : ''));
}

export function readerDocument(body: string, options: { dark: boolean; rtl: boolean; lang: string }) {
  const fg = options.dark ? '#e8f1ee' : '#142f38';
  const bg = options.dark ? '#0c1a1d' : '#f4f7f5';
  const accent = options.dark ? '#5fd0b5' : '#167966';
  return `<!DOCTYPE html><html lang="${options.lang.replace(/[^a-z-]/gi, '')}" dir="${options.rtl ? 'rtl' : 'ltr'}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">
<style>body{margin:0;padding:4px 2px 32px;font:16px/1.6 system-ui,sans-serif;color:${fg};background:${bg};word-wrap:break-word}
h1,h2,h3{line-height:1.25}a{color:${accent}}img{max-width:100%;height:auto}table{border-collapse:collapse;width:100%}td,th{border:1px solid #c9d8d3;padding:6px}</style>
</head><body>${sanitizeHtml(body)}</body></html>`;
}
