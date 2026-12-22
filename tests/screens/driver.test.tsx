import { fireEvent, render, screen } from '@testing-library/react-native';

import TripScreen from '@/app/(app)/trip/[id]/index';
import StopScreen from '@/app/(app)/trip/[id]/stop/[stop]';
import { setupI18n } from '@/i18n';

const mockWrite = jest.fn(async () => ({ data: { id: 1 } }));
const mockAdd = jest.fn(async () => undefined);
let mockOnline = true;
let mockOutbox: { path: string; kind: string; state: string }[] = [];
const stop = { id: 3101, sequence: 1, state: 'pending', customer: { id: 81, name: 'Example Mini Mart' }, address: 'Spintex Road', phone: null, latitude: null, longitude: null, notes: null,
  items: [{ product: { id: 601, name: 'Sachet water (bag)' }, quantity: '40', uom: 'bags' }], delivered_at: null, recipient_name: null, problem: null };
let mockTrip = { id: 3001, name: 'TRP-0001', date: '2026-12-22', state: 'planned', vehicle: { id: 41, registration: 'GT 4410-23' }, stops_total: 1, stops_done: 0,
  odometer_start: null, odometer_end: null, started_at: null, completed_at: null, stops: [stop] };

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn(), canGoBack: () => true }, useLocalSearchParams: () => ({ id: '3001', stop: '3101' }) }));
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: jest.fn() }) }));
jest.mock('@/lib/driver', () => ({ ...jest.requireActual('@/lib/driver'), takePhoto: async () => 'cGhvdG8=', readPlace: async () => ({ latitude: 5.6, longitude: -0.1, accuracy_m: 12 }) }));
jest.mock('@/state/app', () => ({
  useApp: () => ({
    api: {
      trip: jest.fn(), gateWrite: mockWrite, fuelPath: '/fleet/fuel-entries',
      tripStartPath: (id: number) => `/logistics/trips/${id}/start`, tripCompletePath: (id: number) => `/logistics/trips/${id}/complete`,
      stopProofPath: (id: number) => `/logistics/stops/${id}/proof`, stopProblemPath: (id: number) => `/logistics/stops/${id}/problems`,
    },
    queue: { add: mockAdd }, online: mockOnline, newKey: () => 'k-1', outbox: mockOutbox,
  }),
  useServerQuery: () => ({ isPending: false, data: { data: { data: mockTrip } } }),
}));

beforeAll(() => { setupI18n('en'); });
beforeEach(() => { mockWrite.mockClear(); mockAdd.mockClear(); mockOnline = true; mockOutbox = []; mockTrip = { ...mockTrip, state: 'planned' }; });

const confirm = (name: string) => fireEvent.press(screen.getAllByRole('button', { name })[0]);

// Why: a trip starts with the odometer and the time it happened; without network it
// waits in the outbox with the same key (protected decision, driver writes, 2026-12-22).
it('starts a trip with the odometer, and keeps it when offline', async () => {
  mockOnline = false;
  await render(<TripScreen />);
  await fireEvent.press(screen.getByText('Start the trip'));
  await confirm('Start the trip');
  expect(screen.getByText('Type the odometer reading.')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Odometer reading'), '48 210,5');
  await confirm('Start the trip');
  expect(mockWrite).not.toHaveBeenCalled();
  expect(mockAdd).toHaveBeenCalledWith('trip_start', expect.objectContaining({ path: '/logistics/trips/3001/start', key: 'k-1', body: expect.objectContaining({ odometer: '48210.5', captured_at: expect.any(String) }) }));
});

// Why: a start still in the outbox shows as waiting, never as done, and the stop says
// to start first while the trip has not started anywhere.
it('says a waiting start is waiting, and asks to start before delivering', async () => {
  mockOutbox = [{ path: '/logistics/trips/3001/start', kind: 'trip_start', state: 'waiting' }];
  await render(<TripScreen />);
  expect(screen.getAllByText('Waiting to send').length).toBeGreaterThan(0);
  expect(screen.queryByText('Start the trip')).toBeNull();
  mockOutbox = [];
  await render(<StopScreen />);
  expect(screen.getByText('Start the trip before you deliver.')).toBeTruthy();
});

// Why: proof of delivery needs who received it; photos and the phone's place go with it.
it('saves a delivery with the recipient, a photo and the place', async () => {
  mockTrip = { ...mockTrip, state: 'started' };
  await render(<StopScreen />);
  await fireEvent.press(screen.getByText('Save the delivery'));
  expect(screen.getByText('Type who received it.')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Received by'), 'Akos Mensah');
  await fireEvent.press(screen.getByText('Take a photo'));
  await screen.findByText('Photos: 1 of 5');
  await fireEvent.press(screen.getByText('Save the delivery'));
  await screen.findByText('Saved.');
  expect(mockWrite).toHaveBeenCalledWith('/logistics/stops/3101/proof', expect.objectContaining({ recipient_name: 'Akos Mensah', photos: ['cGhvdG8='], latitude: 5.6, longitude: -0.1, accuracy_m: 12 }), 'k-1');
});

// Why: a problem needs a reason; only "Not delivered" closes the stop (server rule).
it('reports a problem with a reason', async () => {
  mockTrip = { ...mockTrip, state: 'started' };
  await render(<StopScreen />);
  await fireEvent.press(screen.getByText('Report a problem'));
  await fireEvent.press(screen.getByText('Damaged goods'));
  await confirm('Report a problem');
  expect(screen.getByText('Say what happened.')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('What happened'), 'Two bags torn');
  await confirm('Report a problem');
  await screen.findByText('Saved.');
  expect(mockWrite).toHaveBeenCalledWith('/logistics/stops/3101/problems', expect.objectContaining({ type: 'damage', reason: 'Two bags torn' }), 'k-1');
});
