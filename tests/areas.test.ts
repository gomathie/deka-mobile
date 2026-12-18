import { newActions, splitAreas } from '../src/lib/areas';

const keys = (list: { key: string }[]) => list.map(item => item.key);

// Why: the owner asked for five menus (2026-12-19). Home, New and More are
// fixed; the two between them follow the server's flags, so every role gets
// five and nobody sees a menu they may not use.
it('gives an owner invoices and approvals, and the rest in More', () => {
  const access = { accounting: true, payments: true, expenses: true, approvals: ['expense'], manufacturing: true, inventory: true, stock_count: true, transfers: true, procedures: true, quality_check: true };
  expect(keys(splitAreas(access).bar)).toEqual(['invoices', 'approvals']);
  expect(keys(splitAreas(access).more)).toEqual(['orders', 'stock', 'procedures', 'transfers', 'batches', 'customers']);
  expect(keys(newActions(access))).toEqual(['payment', 'expense', 'production', 'count']);
});

it('fills both places for an operator without accounting or approvals', () => {
  const access = { approvals: [], manufacturing: true, inventory: true, stock_count: true, procedures: true };
  expect(keys(splitAreas(access).bar)).toEqual(['orders', 'stock']);
  expect(keys(splitAreas(access).more)).toEqual(['procedures']);
  expect(keys(newActions(access))).toEqual(['production', 'count']);
});

it('never offers what the server did not allow', () => {
  expect(splitAreas({})).toEqual({ bar: [], more: [] });
  expect(newActions({})).toEqual([]);
  expect(keys(newActions({ accounting: true, payments: false }))).toEqual([]);
  expect(keys(newActions({ inventory: true, stock_count: false }))).toEqual([]);
});
