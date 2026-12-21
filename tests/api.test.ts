import { createApi, everyPage } from '../src/lib/api';
import type { Session } from '../src/lib/session';

// What the lists ask for. The stand-in server once hid these: it was kinder
// than the real one (compared with dekaerp develop, 2026-12-20).
function asked() {
  const paths: string[] = [];
  const request = async (path: string) => { paths.push(decodeURIComponent(path)); return { data: [] }; };
  return { paths, api: createApi({ request } as unknown as Session) };
}

// Why: the server compares the state exactly. With `not_paid` alone, an
// invoice paid in part leaves "Unpaid" while money is still owed on it.
it('asks for part-paid invoices among the unpaid ones', async () => {
  const { api, paths } = asked();
  await api.invoices('', 'not_paid');
  await api.customerInvoices(41);
  await api.invoices('', 'paid');
  await api.invoices('', 'all');
  expect(paths[0]).toContain('filter[payment_state]=not_paid,partial');
  expect(paths[1]).toContain('filter[payment_state]=not_paid,partial');
  expect(paths[2]).toContain('filter[payment_state]=paid&');
  expect(paths[3]).not.toContain('payment_state');
});

// Why: rows with the same date or name have no fixed order between two pages.
it('gives every list with "Show more" a fixed order', async () => {
  const { api, paths } = asked();
  await api.invoices('', 'all', 2);
  await api.customerInvoices(41, 2);
  await api.customers('', 2);
  await api.searchProducts('', 2);
  await api.transfers('receipts', 2);
  for (const path of paths) expect(path).toMatch(/sort=[^&]*,-?id&page=2/);
});

// Why: the server sends 15 places at a time; the 16th looked like no stock.
it('reads every place a product is kept, and stops', async () => {
  const fetchPage = jest.fn(async (page: number) => ({ data: [page], meta: { current_page: page, last_page: 3 } }));
  expect(await everyPage(fetchPage)).toEqual({ data: [1, 2, 3] });
  expect(await everyPage(async () => ({ data: ['only'] }))).toEqual({ data: ['only'] });
  const endless = jest.fn(async (page: number) => ({ data: [page], meta: { current_page: page, last_page: 9999 } }));
  await everyPage(endless);
  expect(endless).toHaveBeenCalledTimes(20);
});

// The lead's shapes of 2026-12-20 04:28. `name` would miss codes and
// customers, and products/products needs a permission a storekeeper may lack.
it('searches by text, scans on the stock list, and asks for the lots', async () => {
  const { api, paths } = asked();
  await api.invoices('oak street', 'all');
  await api.searchProducts('PT-100');
  await api.productByBarcode('6001234500017');
  await api.quantities(504);
  expect(paths[0]).toContain('filter[search]=oak street&');
  expect(paths[1]).toMatch(/^\/inventories\/products\?filter\[search\]=PT-100&/);
  expect(paths[2]).toBe('/inventories/products?filter[barcode]=6001234500017&include=uom');
  expect(paths[3]).toContain('include=product,location,lot&');
});

// Why: production lists virtual places too ("Inventory Adjustment" at minus
// 120 in company 10, 2026-12-21); shown, they look like stock to count.
it('keeps only real places among a product\'s stock', async () => {
  const at = (id: number, type?: string) => ({ id, location: { id, name: 'P', ...(type ? { type } : {}) } });
  const rows = [at(1, 'internal'), at(2, 'inventory'), at(3, 'supplier'), at(4, 'customer'), at(5, 'production'), at(6)];
  const request = async () => ({ data: rows, meta: { current_page: 1, last_page: 1 } });
  const api = createApi({ request } as unknown as Session);
  expect((await api.quantities(64)).data.map(row => row.id)).toEqual([1, 6]);
});

// Why: an order planned for yesterday and not finished is still today's work;
// `filter[scheduled]=today` hid it (lead, 2026-12-21 15:10). Every page, so
// a busy factory's later orders are not cut off.
it('asks for every unfinished order, whatever day it was planned for', async () => {
  const paths: string[] = [];
  const request = async (path: string) => {
    paths.push(path);
    const page = Number(new URL(path, 'http://x').searchParams.get('page'));
    return { data: [{ id: page }], meta: { current_page: page, last_page: 2 } };
  };
  const api = createApi({ request } as unknown as Session);
  expect((await api.orders()).data.map(order => order.id)).toEqual([1, 2]);
  const asked = new URL(paths[0], 'http://x').searchParams;
  expect(asked.get('filter[state]')).toBe('confirmed,progress,to_close');
  expect(asked.has('filter[scheduled]')).toBe(false);
  expect(paths).toHaveLength(2);
});
