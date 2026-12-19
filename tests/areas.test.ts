import { newActions, splitAreas } from '../src/lib/areas';

const split = (access: Parameters<typeof splitAreas>[0]) => {
  const { bar, areas } = splitAreas(access);
  return { bar: bar?.key, areas: areas.map(area => area.key) };
};
const news = (access: Parameters<typeof newActions>[0]) => newActions(access).map(action => action.key);

// Why: the owner asked for five menus, one of them Work (2026-12-19). One
// place follows the server's flags, so every role with work gets five and
// nobody sees a menu they may not use. Work lists everything allowed.
it('gives an owner Invoices in the bar and every area in Work', () => {
  const access = { accounting: true, payments: true, expenses: true, approvals: true, manufacturing: true, inventory: true, stock_count: true, transfers: true, procedures: true, quality_check: true };
  expect(split(access)).toEqual({ bar: 'invoices', areas: ['invoices', 'approvals', 'customers', 'expenses', 'orders', 'stock', 'transfers', 'batches', 'procedures'] });
  expect(news(access)).toEqual(['payment', 'expense', 'production', 'count']);
});

it('gives an operator Production in the bar, without accounting or approvals', () => {
  const access = { approvals: false, manufacturing: true, inventory: true, stock_count: true, procedures: true };
  expect(split(access)).toEqual({ bar: 'orders', areas: ['orders', 'stock', 'procedures'] });
  expect(news(access)).toEqual(['production', 'count']);
});

it('never offers what the server did not allow', () => {
  expect(split({})).toEqual({ bar: undefined, areas: [] });
  expect(news({})).toEqual([]);
  expect(news({ accounting: true, payments: false })).toEqual([]);
  expect(news({ inventory: true, stock_count: false })).toEqual([]);
});

// A form is not a list: it may be a tile in Work, never one of the five menus.
it('never gives the expense form a menu of its own', () => {
  expect(split({ expenses: true })).toEqual({ bar: undefined, areas: ['expenses'] });
});
