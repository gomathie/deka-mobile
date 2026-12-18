import { readerDocument, sanitizeHtml } from '../src/lib/html';

it('removes scripts, event handlers and active content from a procedure', () => {
  const dirty = '<h2 onclick="steal()">Steps</h2><script>alert(1)</script><iframe src="https://x"></iframe><p style="x">Count<img src=x onerror=alert(1)></p><a href="javascript:alert(1)">bad</a><a href="https://example.test/guide">good</a>';
  const clean = sanitizeHtml(dirty);
  expect(clean).toBe('<h2>Steps</h2><p>Count<img></p><a>bad</a><a href="https://example.test/guide">good</a>');
});

it('keeps the reader page off the network and without JavaScript', () => {
  const page = readerDocument('<p>Hi</p>', { dark: false, rtl: true, lang: 'ar' });
  expect(page).toContain("default-src 'none'");
  expect(page).toContain('dir="rtl"');
  expect(page).toContain('<p>Hi</p>');
});
