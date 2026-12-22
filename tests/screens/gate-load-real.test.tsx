import { render, screen } from '@testing-library/react-native';

import LoadWithoutInvoice from '@/app/(app)/gate/load';
import { setupI18n } from '@/i18n';
import { createApi } from '@/lib/api';

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn(), canGoBack: () => true } }));
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: jest.fn() }) }));
jest.mock('@/state/app', () => ({
  useApp: () => ({ api: {}, queue: {}, online: true, newKey: () => 'k-1', company: { id: 9, currency: 'GHS' } }),
  useServerQuery: () => ({ isPending: false, error: new (require('@/lib/session').RequestError)(403, 'This action is unauthorized.') }),
}));

beforeAll(() => { setupI18n('en'); });

// Why: on the real server the product list needs the sell right for now; a
// loader without it is sent to a supervisor, not shown an error (lead, 2026-12-22).
it('sends a loader without the product list to a supervisor', async () => {
  await render(<LoadWithoutInvoice />);
  expect(screen.getByText('You cannot load without an invoice yet. Ask a supervisor, or load a paid sale from the list.')).toBeTruthy();
});

// Why: there is no gate/vehicles (D-GF-14); lorries seen before are the drivers' last vehicles.
it("offers the drivers' last vehicles as the lorries seen before", async () => {
  const request = jest.fn(async (_path: string) => ({ data: [
    { id: 61, name: 'Kwame Asare', phone: null, customer: null, last_vehicle: 'GR 1187-25', last_seen_at: '2026-12-21T10:00:00Z' },
    { id: 62, name: 'Ama Owusu', phone: null, customer: null, last_vehicle: null, last_seen_at: null },
  ] }));
  const api = createApi({ request } as never);
  const answer = await api.gateVehicles('1187');
  expect(request.mock.calls[0][0]).toBe('/water-factory/gate/drivers?filter[search]=1187');
  expect(answer.data).toEqual([{ registration: 'GR 1187-25', driver_name: 'Kwame Asare', gate_driver_id: 61, customer: null, last_loaded_at: '2026-12-21T10:00:00Z' }]);
});
