import { attentionLook } from '../src/lib/attention';

const item = (id: string, type = id) => ({ id, type, label: 'Server words', count: 2 });

it('opens what waits only for someone who may open it', () => {
  expect(attentionLook(item('transfers_ready'), ['transfers']).href).toBe('/transfers');
  expect(attentionLook(item('transfers_ready'), []).href).toBeUndefined();
  expect(attentionLook(item('purchase_orders_to_approve', 'approvals'), ['approvals']).href).toBe('/approvals');
});

// Why: a newer server may send something this version does not know (lead, 2026-12-19 10:58).
it('shows the label of an unknown item, without a link', () => {
  expect(attentionLook(item('something_new'), ['invoices', 'approvals'])).toMatchObject({ words: undefined, href: undefined });
});

it('uses the problem colour only for what is late', () => {
  expect(attentionLook(item('overdue_invoices'), []).bg).toBe('problem');
  expect(attentionLook(item('transfers_ready'), []).bg).not.toBe('problem');
});
