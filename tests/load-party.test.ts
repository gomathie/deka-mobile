import { emptyParty, partyBody, withBuyerDriver } from '../src/components/load-party';

jest.mock('@/state/app', () => ({ useApp: () => ({}), useServerQuery: () => ({}) }));

// Why: a picked driver goes by id; a typed one is made by the server inside the
// same write, so a load replayed from the outbox makes him once (lead, D-GF-15).
it('names a known driver by id and a new one by name', () => {
  expect(partyBody({ ...emptyParty, registration: 'GR 1187-25 ', driverId: 61, driverName: 'Kwame Asare' })).toEqual({ registration: 'GR 1187-25', gate_driver_id: 61 });
  expect(partyBody({ ...emptyParty, registration: 'GT 7730-25', driverName: ' Kojo Badu ', phone: '' })).toEqual({ registration: 'GT 7730-25', driver: { name: 'Kojo Badu', phone: undefined } });
  expect(partyBody({ ...emptyParty, registration: 'GT 7730-25' })).toEqual({ registration: 'GT 7730-25' });
});

// Why: the buyer is usually the driver (owner, 2026-12-31). Picking a buyer
// fills his linked driver and last vehicle, never over what the guard typed,
// and a driver linked to someone else is not taken.
const esi = { id: 101, name: 'Esi Mensah' };
const drivers = [
  { id: 70, name: 'Esi Mensah', phone: '024 000 0070', customer: { id: 999, name: 'Other shop' }, last_vehicle: 'GR 9-25', last_seen_at: null },
  { id: 71, name: 'Esi Mensah', phone: '024 000 0071', customer: esi, last_vehicle: 'GR 71-25', last_seen_at: null },
];

it('fills the driver and vehicle linked to the buyer', () => {
  const filled = withBuyerDriver({ ...emptyParty, customer: esi }, esi, drivers);
  expect([filled.driverId, filled.driverName, filled.phone, filled.registration]).toEqual([71, 'Esi Mensah', '024 000 0071', 'GR 71-25']);
});

it('keeps a driver and vehicle the guard already typed', () => {
  const typed = { ...emptyParty, customer: esi, driverName: 'Kojo Badu', registration: 'GT 1-25' };
  const kept = withBuyerDriver(typed, esi, drivers);
  expect([kept.driverId, kept.driverName, kept.registration]).toEqual([null, 'Kojo Badu', 'GT 1-25']);
});

it('changes nothing when no driver is linked to the buyer', () => {
  const party = { ...emptyParty, customer: esi };
  expect(withBuyerDriver(party, esi, [drivers[0]])).toBe(party);
});
