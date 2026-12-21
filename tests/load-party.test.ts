import { emptyParty, partyBody } from '../src/components/load-party';

jest.mock('@/state/app', () => ({ useApp: () => ({}), useServerQuery: () => ({}) }));

// Why: a picked driver goes by id; a typed one is made by the server inside the
// same write, so a load replayed from the outbox makes him once (lead, D-GF-15).
it('names a known driver by id and a new one by name', () => {
  expect(partyBody({ ...emptyParty, registration: 'GR 1187-25 ', driverId: 61, driverName: 'Kwame Asare' })).toEqual({ registration: 'GR 1187-25', gate_driver_id: 61 });
  expect(partyBody({ ...emptyParty, registration: 'GT 7730-25', driverName: ' Kojo Badu ', phone: '' })).toEqual({ registration: 'GT 7730-25', driver: { name: 'Kojo Badu', phone: undefined } });
  expect(partyBody({ ...emptyParty, registration: 'GT 7730-25' })).toEqual({ registration: 'GT 7730-25' });
});
