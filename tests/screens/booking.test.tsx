import { fireEvent, render, screen } from '@testing-library/react-native';

import Bookings from '@/app/(app)/(tabs)/bookings';
import BookingScreen from '@/app/(app)/booking/[id]';
import NewBooking from '@/app/(app)/booking/new';
import { setupI18n } from '@/i18n';
import { windowTime } from '@/lib/booking';

const none = { cancel: false, check_out: false, check_in: false, approve: false, refuse: false, reschedule: false, driver: false };
const row = (id: number, state: string, extra: object = {}) => ({
  id, state, state_label: state === 'in_use' ? 'In use' : state[0].toUpperCase() + state.slice(1), starts_at: '2026-12-22T09:00:00Z', ends_at: '2026-12-22T12:00:00Z',
  purpose: { value: 'bank', label: 'Bank' }, reason: 'Deposit (demo)', destination: null, passengers: null, needs_driver: false,
  vehicle: { id: 52, name: 'Toyota Hilux', registration: 'GT 1190-24' }, vehicle_type: null, driver: null, requester: { id: 3, name: 'Kofi Mensah' },
  mine: true, created_at: '2026-12-21T10:00:00Z', decided_at: null, decision_note: null, checked_out_at: null, odometer_out: null, fuel_out: null,
  checked_in_at: null, odometer_in: null, fuel_in: null, damage_reported: false, return_note: null, actions: none, ...extra,
});
const options = { purposes: [{ value: 'bank', label: 'Bank' }], vehicle_types: [{ id: 1, name: 'Saloon' }], may_request: true, may_review: false };

const mockRequest = jest.fn(async (_body: unknown, _key: string) => ({ data: { id: 7009 } }));
const mockAction = jest.fn(async (_id: number, _action: string, _body: unknown, _key: string) => ({ data: {} }));
let mockAccess: Record<string, boolean> = { fleet_booking: true };
let mockRows: object[] = [];
let mockBooking: object = row(7002, 'approved');

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn(), replace: jest.fn(), canGoBack: () => true }, useLocalSearchParams: () => ({ id: '7002' }) }));
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: jest.fn() }) }));
jest.mock('@/hooks/use-list-back', () => ({ useListBack: () => undefined }));
jest.mock('@/lib/booking', () => ({ ...jest.requireActual('@/lib/booking'), takeUploadPhoto: async () => ({ uri: 'file:///p.jpg', name: 'p.jpg', type: 'image/jpeg' }) }));
jest.mock('@/state/app', () => ({
  useApp: () => ({
    api: { bookings: jest.fn(), booking: jest.fn(), bookingOptions: jest.fn(), freeVehicles: jest.fn(), freeDrivers: jest.fn(), requestBooking: mockRequest, bookingAction: mockAction },
    access: mockAccess, online: true, newKey: () => 'k-1',
  }),
  useServerQuery: (key: string[]) => ({
    isPending: false,
    data: { data: key[0] === 'booking-options' ? { data: options } : key[0] === 'booking' ? { data: mockBooking } : { data: key[0] === 'booking-free' ? [] : key[0] === 'booking-drivers' ? [{ id: 1, name: 'Kwame Driver (demo)' }] : mockRows } },
  }),
}));

beforeAll(() => { setupI18n('en'); });
beforeEach(() => { mockRequest.mockClear(); mockAction.mockClear(); mockAccess = { fleet_booking: true }; });

const confirm = (name: string) => fireEvent.press(screen.getAllByRole('button', { name })[0]);

// Why: my bookings come in three lists, and only a booking manager sees the
// requests to decide (lead's fleet contract, 2026-12-22; the server still checks).
it('splits my bookings and shows the review list only to a manager', async () => {
  mockRows = [row(7001, 'requested'), row(7002, 'in_use'), row(7003, 'returned')];
  await render(<Bookings />);
  expect(screen.getByText('Requested')).toBeTruthy();
  expect(screen.queryByText('Returned')).toBeNull();
  expect(screen.queryByText('To decide')).toBeNull();
  await fireEvent.press(screen.getByText('Past'));
  expect(screen.getByText('Returned')).toBeTruthy();
  mockAccess = { fleet_booking: true, fleet_booking_review: true };
  await render(<Bookings />);
  expect(screen.getByText('To decide')).toBeTruthy();
});

// Why: the phone stops a plainly empty form; the window goes as two times on one day.
it('asks for a vehicle with the window, the purpose and the reason', async () => {
  await render(<NewBooking />);
  await fireEvent.press(screen.getByText('Send the request'));
  expect(screen.getByText('Type a time, like 08:00.')).toBeTruthy();
  expect(screen.getByText('Say why you need it.')).toBeTruthy();
  await fireEvent.press(screen.getByText('Tomorrow'));
  await fireEvent.changeText(screen.getByLabelText('From'), '08:00');
  await fireEvent.changeText(screen.getByLabelText('Until'), '11:30');
  await fireEvent.press(screen.getByLabelText('Purpose: Choose'));
  await fireEvent.press(screen.getByText('Bank'));
  await fireEvent.changeText(screen.getByLabelText('Why you need it'), 'Deposit (demo)');
  await fireEvent.press(screen.getByText('Send the request'));
  expect(mockRequest).toHaveBeenCalledWith(expect.objectContaining({
    starts_at: windowTime(1, '08:00'), ends_at: windowTime(1, '11:30'), purpose: 'bank', reason: 'Deposit (demo)', needs_driver: false,
  }), 'k-1');
});

// Why: the buttons are the server's `actions`; none shows when the server allows none.
it('shows only the actions the server allows, and a refusal needs a reason', async () => {
  mockBooking = row(7002, 'returned');
  await render(<BookingScreen />);
  expect(screen.queryByText('Cancel booking')).toBeNull();
  expect(screen.queryByText('Pick up')).toBeNull();
  mockBooking = row(7001, 'requested', { actions: { ...none, approve: true, refuse: true } });
  await render(<BookingScreen />);
  expect(screen.queryByText('Cancel booking')).toBeNull();
  await fireEvent.press(screen.getByText('Refuse'));
  await confirm('Refuse');
  expect(screen.getByText('Say why it is refused.')).toBeTruthy();
  expect(mockAction).not.toHaveBeenCalled();
  await fireEvent.changeText(screen.getByLabelText('Why it is refused'), 'No vehicle that day');
  await confirm('Refuse');
  expect(mockAction).toHaveBeenCalledWith(7001, 'refuse', { reason: 'No vehicle that day' }, 'k-1');
});

// Why: pick-up sends the odometer, the fuel level and the photos as multipart.
it('picks up the vehicle with the odometer, the fuel and a photo', async () => {
  mockBooking = row(7002, 'approved', { actions: { ...none, check_out: true, cancel: true } });
  await render(<BookingScreen />);
  await fireEvent.press(screen.getByText('Pick up'));
  await confirm('Pick up');
  expect(screen.getByText('Type the odometer reading.')).toBeTruthy();
  expect(screen.getByText('Choose the fuel level.')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Odometer reading'), '38 810,5');
  await fireEvent.press(screen.getByText('75%'));
  await fireEvent.press(screen.getByText('Take a photo (0 of 4)'));
  await screen.findByText('Take a photo (1 of 4)');
  await confirm('Pick up');
  const [id, action, body] = mockAction.mock.calls[0];
  expect([id, action]).toEqual([7002, 'check-out']);
  expect(body).toBeInstanceOf(FormData);
});

// Why: a booking that needs a driver can name one at approval (lead, v1.25.20); it is
// optional, and a self-drive booking shows no driver choice. The detail names the driver.
it('names a driver when approving a booking that needs one', async () => {
  mockBooking = row(7001, 'requested', { actions: { ...none, approve: true } });
  await render(<BookingScreen />);
  await fireEvent.press(screen.getByText('Approve'));
  expect(screen.queryByLabelText(/^Driver:/)).toBeNull();
  mockBooking = row(7001, 'requested', { needs_driver: true, actions: { ...none, approve: true } });
  await render(<BookingScreen />);
  await fireEvent.press(screen.getByText('Approve'));
  await fireEvent.press(screen.getByLabelText(/^Driver:/));
  await fireEvent.press(screen.getByText('Kwame Driver (demo)'));
  await confirm('Approve');
  expect(mockAction).toHaveBeenCalledWith(7001, 'approve', expect.objectContaining({ vehicle_id: 52, driver_id: 1 }), 'k-1');
  mockBooking = row(7001, 'approved', { needs_driver: true, driver: { id: 1, name: 'Kwame Driver (demo)' } });
  await render(<BookingScreen />);
  expect(screen.getByText('Driver: Kwame Driver (demo)')).toBeTruthy();
});

// Why: a manager may change or clear the driver of an approved booking that needs one
// (lead, v1.25.21); "No driver" is sent as null. The button follows the server's
// `actions.driver`, so without it there is no change.
it('changes or clears the driver of an approved booking', async () => {
  mockBooking = row(7002, 'approved', { needs_driver: true, actions: { ...none, reschedule: true } });
  await render(<BookingScreen />);
  expect(screen.queryByText('Change the driver')).toBeNull();
  mockBooking = row(7002, 'approved', { needs_driver: true, driver: { id: 2, name: 'Esi Driver (demo)' }, actions: { ...none, driver: true } });
  await render(<BookingScreen />);
  await fireEvent.press(screen.getByText('Change the driver'));
  await fireEvent.press(screen.getByLabelText(/^Driver:/));
  await fireEvent.press(screen.getByText('Kwame Driver (demo)'));
  await confirm('Save the driver');
  expect(mockAction).toHaveBeenLastCalledWith(7002, 'driver', { driver_id: 1 }, 'k-1');
  await fireEvent.press(screen.getByText('Change the driver'));
  await fireEvent.press(screen.getByLabelText(/^Driver:/));
  await fireEvent.press(screen.getByText('No driver'));
  await confirm('Save the driver');
  expect(mockAction).toHaveBeenLastCalledWith(7002, 'driver', { driver_id: null }, 'k-1');
});
