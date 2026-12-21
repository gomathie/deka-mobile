import { readerDocument, readerNavigation, sanitizeHtml } from '../src/lib/html';

it('removes scripts, event handlers and active content from a procedure', () => {
  const dirty = '<h2 onclick="steal()">Steps</h2><script>alert(1)</script><iframe src="https://x"></iframe><p style="x">Count<img src=x onerror=alert(1)></p><a href="javascript:alert(1)">bad</a><a href="https://example.test/guide">good</a>';
  const clean = sanitizeHtml(dirty);
  expect(clean).toBe('<h2>Steps</h2><p>Count<img></p><a>bad</a><a href="https://example.test/guide">good</a>');
});

it('keeps the reader page off the network and without JavaScript', () => {
  const page = readerDocument('<p>Hi</p>', { fg: '#1F2933', bg: '#FFFFFF', soft: '#E6E2DA', onSoft: '#1F2933', line: '#E6E2DA', rtl: true, lang: 'ar' });
  expect(page).toContain("default-src 'none'");
  expect(page).toContain('dir="rtl"');
  expect(page).toContain('<p>Hi</p>');
});

// Review of 2026-12-18: nested tags and attributes after "/" got through the one-pass sanitiser.
it('cannot be tricked into rebuilding a removed tag or attribute', () => {
  const tricks = [
    '<me<iframe>ta http-equiv="refresh" content="0;url=https://evil.example">',
    '<scr<iframe>ipt>alert(1)</scr<iframe>ipt>',
    '<a/href="data:text/html,<script>alert(1)</script>">x</a>',
    '<img/src="https://tracker.example/p.png">',
    '<a href="https://ok.example"onclick="steal()">y</a>',
    '<<script>script>alert(1)<</script>/script>',
    '<!-- unclosed <script>alert(1)</script>',
    '<svg><script>alert(1)</script></svg><math><mi>x</mi></math>',
  ];
  for (const dirty of tricks) {
    const clean = sanitizeHtml(dirty).toLowerCase();
    expect(clean).not.toMatch(/<(script|meta|iframe|svg|math|object|embed|base|link|form)\b/);
    expect(clean).not.toMatch(/\son[a-z]+=/);
    expect(clean).not.toContain('data:text');
    expect(clean).not.toContain('tracker.example');
    expect(sanitizeHtml(sanitizeHtml(dirty))).toBe(sanitizeHtml(dirty));
  }
  expect(sanitizeHtml('<a href="https://ok.example"onclick="steal()">y</a>')).toBe('<a href="https://ok.example">y</a>');
});

it('keeps ordinary procedure formatting', () => {
  const html = '<h2>Before you start</h2><ol start="2"><li><strong>Check</strong> the <em>note</em>.</li></ol><table><tr><td colspan="2">A &amp; B</td></tr></table><p>5 < 6</p>';
  expect(sanitizeHtml(html)).toBe('<h2>Before you start</h2><ol start="2"><li><strong>Check</strong> the <em>note</em>.</li></ol><table><tr><td colspan="2">A &amp; B</td></tr></table><p>5 &lt; 6</p>');
});

it('the reader loads only its own document and opens only tapped web links', () => {
  expect(readerNavigation({ url: 'about:blank', navigationType: 'other' }, 'ios')).toBe('load');
  expect(readerNavigation({ url: 'https://example.test/guide', navigationType: 'click' }, 'ios')).toBe('open');
  expect(readerNavigation({ url: 'https://evil.example', navigationType: 'other' }, 'ios')).toBe('block');
  // Android always says "other"; a tap is the only way to navigate there.
  expect(readerNavigation({ url: 'https://example.test/guide', navigationType: 'other' }, 'android')).toBe('open');
  for (const os of ['ios', 'android']) {
    expect(readerNavigation({ url: 'data:text/html,<p>x</p>', navigationType: 'click' }, os)).toBe('block');
    expect(readerNavigation({ url: 'http://plain.example', navigationType: 'click' }, os)).toBe('block');
    expect(readerNavigation({ url: 'javascript:alert(1)', navigationType: 'click' }, os)).toBe('block');
  }
});
