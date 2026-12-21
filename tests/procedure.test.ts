import { procedureWithoutLinks, type Procedure } from '../src/lib/api';

// Protected by the reader: short-lived attachment links never reach the phone's saved copy.
describe('procedureWithoutLinks', () => {
  it('keeps the text and file names, drops every attachment link', () => {
    const procedure: Procedure = {
      id: 1, title: 'Receiving a delivery', folder: 'Warehouse', version: 3, published_at: '2026-12-12T09:00:00+00:00',
      body_html: '<p>Steps</p>',
      attachments: [{ name: 'Checklist.pdf', size: 84211, url: 'https://files.example.test/a.pdf?sig=abc' }],
    };
    const kept = procedureWithoutLinks({ data: procedure });
    expect(kept.data.body_html).toBe('<p>Steps</p>');
    expect(kept.data.attachments).toEqual([{ name: 'Checklist.pdf', size: 84211 }]);
    expect(JSON.stringify(kept)).not.toContain('sig=abc');
    expect(procedure.attachments[0].url).toBeDefined();
  });
});
