import type { InvoiceLine } from '../src/lib/api';
import { lineDiscount, lineGroups } from '../src/lib/invoice-lines';

const line = (id: number, display_type: string, name: string, extra: Partial<InvoiceLine> = {}): InvoiceLine =>
  ({ id, display_type, name, quantity: 1, price_unit: 0, price_total: '0', ...extra });

// Lead, 14:40: only `product` lines are goods; sections and notes are the
// person's own headings; tax, payment-term and other lines are never shown.
it('shows product lines under their section headings and hides the server balancing lines', () => {
  const groups = lineGroups([
    line(1, 'product', 'Delivery'),
    line(2, 'line_section', 'Goods'),
    line(3, 'product', 'Packing tape'),
    line(4, 'line_note', '  Delivered to the main gate.  '),
    line(5, 'tax', 'VAT 15%', { price_total: '120' }),
    line(6, 'payment_term', ''),
    line(7, 'rounding', 'Rounding'),
  ]);
  expect(groups.map(g => g.title)).toEqual([undefined, 'Goods']);
  expect(groups[0].lines.map(l => l.id)).toEqual([1]);
  expect(groups[1].lines.map(l => l.id)).toEqual([3]);
  expect(groups[1].notes).toEqual(['Delivered to the main gate.']);
});

it('leaves out a heading with nothing under it, and lines with no type', () => {
  const groups = lineGroups([line(1, 'line_section', 'Empty'), line(2, 'line_section', 'Goods'), line(3, 'product', 'Tape'), { ...line(4, 'product', 'Untyped'), display_type: null }]);
  expect(groups).toHaveLength(1);
  expect(groups[0].title).toBe('Goods');
  expect(groups[0].lines.map(l => l.id)).toEqual([3]);
  expect(lineGroups(undefined)).toEqual([]);
});

it('reads the discount as a percentage, and nothing when there is none', () => {
  expect(lineDiscount({ discount: '10.00' })).toBe(10);
  expect(lineDiscount({ discount: '0.00' })).toBeUndefined();
  expect(lineDiscount({ discount: null })).toBeUndefined();
  expect(lineDiscount({})).toBeUndefined();
});
