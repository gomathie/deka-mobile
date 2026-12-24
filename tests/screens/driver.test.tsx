import { fireEvent, render, screen } from '@testing-library/react-native';

import Fuel from '@/app/(app)/fuel';
import TripScreen from '@/app/(app)/trip/[id]/index';
import StopScreen from '@/app/(app)/trip/[id]/stop/[stop]';
import TripProblem from '@/app/(app)/trip-problem';
import { setupI18n } from '@/i18n';

const mockWrite = jest.fn(async () => ({ data: { id: 1 } }));
const mockAdd = jest.fn(async () => undefined);
let mockOnline = true;
let mockOutbox: { path: string; kind: string; state: string }[] = [];
const stop = {
  id: 3101, sequence: 1, type: 'delivery', state: 'pending', contact_name: 'Akos Mensah', contact_phone: null, instructions: 'Back door',
  planned_arrival_at: null, latitude: null, longitude: null,
  shipment: { id: 5101, name: 'SHP-0101', state: 'out_for_delivery', customer: 'Example Mini Mart', destination: 'Spintex Road' },
  actions: { deliver: false, fail: false },
};
const dispatched = {
  id: 3001, name: 'TRP-0001', state: 'dispatched', state_label: 'Dispatched', planned_start_at: null, planned_end_at: null, actual_start_at: null, actual_end_at: null,
  vehicle: { id: 41, name: 'Isuzu NQR', registration: 'GT 4410-23' }, stops: [stop], actions: { start: true, complete: false, fuel: true, problem: true },
};
const onRoad = { ...dispatched, state: 'in_progress', state_label: 'In progress', actions: { start: false, complete: true, fuel: true, problem: true }, stops: [{ ...stop, actions: { deliver: true, fail: true } }] };
let mockTrip: typeof dispatched = dispatched;

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn(), canGoBack: () => true }, useLocalSearchParams: () => ({ id: '3001', stop: '3101', trip: '3001', registration: 'GT 4410-23', name: 'TRP-0001' }) }));
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: jest.fn() }) }));
jest.mock('@/lib/driver', () => ({ ...jest.requireActual('@/lib/driver'), takePhoto: async () => 'cGhvdG8=', readPlace: async () => ({ latitude: 5.6, longitude: -0.1, accuracy_m: 12 }) }));
jest.mock('@/state/app', () => {
  const { createApi } = jest.requireActual('@/lib/api');
  const paths = createApi({ request: jest.fn() });
  return {
    useApp: () => ({
      api: { ...paths, trip: jest.fn(), gateWrite: mockWrite },
      queue: { add: mockAdd }, online: mockOnline, newKey: () => 'k-1', outbox: mockOutbox,
    }),
    useServerQuery: () => ({ isPending: false, data: { data: { data: mockTrip } } }),
  };
});

beforeAll(() => { setupI18n('en'); });
beforeEach(() => { mockWrite.mockClear(); mockAdd.mockClear(); mockOnline = true; mockOutbox = []; mockTrip = dispatched; });

const confirm = (name: string) => fireEvent.press(screen.getAllByRole('button', { name })[0]);

// Why: the trip's buttons are the server's actions (lead's contract, v1.25.19), and a start
// carries no reading; without network it waits in the outbox with its key (protected
// decision, driver writes, 2026-12-22).
it('starts a dispatched trip with no reading, and keeps it when offline', async () => {
  mockOnline = false;
  await render(<TripScreen />);
  expect(screen.getByText('Dispatched')).toBeTruthy();
  expect(screen.queryByText('Finish the trip')).toBeNull();
  await fireEvent.press(screen.getByText('Start the trip'));
  await confirm('Start the trip');
  expect(mockWrite).not.toHaveBeenCalled();
  expect(mockAdd).toHaveBeenCalledWith('trip_start', expect.objectContaining({ path: '/logistics/driver/trips/3001/start', key: 'k-1', body: { happened_at: expect.any(String) } }));
});

// Why: a start still in the outbox shows as waiting, never as done; finish comes next,
// and the stop says delivery waits until DEKA has the start.
it('says a waiting start is waiting, and the stop waits for it', async () => {
  mockOutbox = [{ path: '/logistics/driver/trips/3001/start', kind: 'trip_start', state: 'waiting' }];
  await render(<TripScreen />);
  expect(screen.getAllByText('Waiting to send').length).toBeGreaterThan(0);
  expect(screen.queryByText('Start the trip')).toBeNull();
  expect(screen.getByText('Finish the trip')).toBeTruthy();
  await render(<StopScreen />);
  expect(screen.getByText(/The start is waiting to send/)).toBeTruthy();
  expect(screen.queryByText('Save the delivery')).toBeNull();
});

// Why: proof of delivery needs who received it; one photo (as text, so it can wait) and
// the phone's place go with it, to the trip's own stop path.
it('saves a delivery with the recipient, a photo and the place', async () => {
  mockTrip = onRoad;
  await render(<StopScreen />);
  await fireEvent.press(screen.getByText('Save the delivery'));
  expect(screen.getByText('Type who received it.')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Received by'), 'Akos Mensah');
  await fireEvent.press(screen.getByText('Take a photo'));
  await screen.findByText('Remove the photo');
  await fireEvent.press(screen.getByText('Save the delivery'));
  await screen.findByText('Saved.');
  expect(mockWrite).toHaveBeenCalledWith('/logistics/driver/trips/3001/stops/3101/deliver',
    expect.objectContaining({ recipient_name: 'Akos Mensah', photo_base64: 'cGhvdG8=', latitude: 5.6, longitude: -0.1, accuracy_m: 12 }), 'k-1');
});

// Why: "not delivered" needs a reason and goes to the stop's fail path (server rule).
it('says a stop was not delivered, with a reason', async () => {
  mockTrip = onRoad;
  await render(<StopScreen />);
  await fireEvent.press(screen.getByText('Not delivered'));
  await confirm('Not delivered');
  expect(screen.getByText('Say what happened.')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('What happened'), 'Shop closed');
  await confirm('Not delivered');
  await screen.findByText('Saved.');
  expect(mockWrite).toHaveBeenCalledWith('/logistics/driver/trips/3001/stops/3101/fail', expect.objectContaining({ reason: 'Shop closed', happened_at: expect.any(String) }), 'k-1');
});

// Why: a fuel entry needs litres, the amount and the reading, with the fuel's kind;
// it goes to the trip, which names its own vehicle.
it('adds fuel to the trip with litres, amount, reading and kind', async () => {
  await render(<Fuel />);
  await fireEvent.press(screen.getByText('Save'));
  expect(screen.getByText('Type the litres.')).toBeTruthy();
  expect(screen.getByText('Type the amount paid.')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Litres'), '40,5');
  await fireEvent.changeText(screen.getByLabelText('Amount paid'), '620');
  await fireEvent.changeText(screen.getByLabelText('Odometer reading'), '48 250');
  await fireEvent.press(screen.getByText('Petrol'));
  await fireEvent.press(screen.getByText('Save'));
  await screen.findByText('Saved.');
  expect(mockWrite).toHaveBeenCalledWith('/logistics/driver/trips/3001/fuel-entries',
    expect.objectContaining({ litres: '40.5', amount: '620', odometer: '48250', fuel_type: 'petrol' }), 'k-1');
});

// Why: a problem on the road needs its kind and what happened; it lands on the trip.
it('reports a problem on the trip with its kind', async () => {
  await render(<TripProblem />);
  await fireEvent.press(screen.getByText('Send the report'));
  expect(screen.getByText('Choose what kind of problem.')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText(/What kind of problem/));
  await fireEvent.press(screen.getByText('Delay'));
  await fireEvent.changeText(screen.getByLabelText('What happened'), 'Traffic at Tema');
  await fireEvent.press(screen.getByText('Send the report'));
  await screen.findByText('Saved.');
  expect(mockWrite).toHaveBeenCalledWith('/logistics/driver/trips/3001/problems', expect.objectContaining({ kind: 'delay', description: 'Traffic at Tema', happened_at: expect.any(String) }), 'k-1');
});
