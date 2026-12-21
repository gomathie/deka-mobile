import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import ShiftOutput from '@/app/(app)/shift';
import { setupI18n } from '@/i18n';
import type { ShiftFormOptions } from '@/lib/api';

// Protected decision "Offline writes" (widened for manufacturing): shift
// output waits on the phone, and the outbox key is the server's
// submission_key, so a replay returns the stored shift instead of a second one.

const mockAdd = jest.fn(async () => {});
const mockFlush = jest.fn(async () => {});
const mockBack = jest.fn();
let mockOnline = true;
let mockOptions: ShiftFormOptions;

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-router', () => ({ router: { back: () => mockBack(), push: jest.fn(), canGoBack: () => true } }));
const mockInvalidate = jest.fn(async () => {});
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: mockInvalidate }) }));
jest.mock('@/state/app', () => ({
  useApp: () => ({ api: { shiftOptions: jest.fn(), shiftPath: '/water-factory/shifts' }, queue: { add: mockAdd, flush: mockFlush }, online: mockOnline, newKey: () => 'shift-key' }),
  useServerQuery: () => ({ isPending: false, error: null, data: { data: { data: mockOptions }, fromCache: false } }),
}));

beforeAll(() => { setupI18n('en'); });
beforeEach(() => {
  jest.clearAllMocks();
  mockOnline = true;
  mockOptions = {
    shift_names: ['morning', 'afternoon', 'night'],
    products: [
      { id: 601, name: 'Sachet water', uom: 'bags', components: [
        { product_id: 504, name: 'Film roll', uom: 'kg', needs_lot: true, lots: [{ id: 71, name: 'FILM-0071' }] },
        { product_id: 506, name: 'Outer bag', uom: 'units', needs_lot: false, lots: [] },
      ] },
      { id: 602, name: 'Bottled water', uom: 'packs', components: [] },
    ],
  };
});

// Why: the form offers the shift running now; pin it so the test does not
// fail between 14:00 and 22:00, when Afternoon is already chosen.
jest.mock('@/lib/shifts', () => ({ ...jest.requireActual('@/lib/shifts'), likelyShift: () => 'morning' }));

const save = () => fireEvent.press(screen.getByRole('button', { name: 'Save shift' }));
async function choose(field: RegExp, option: string) {
  await fireEvent.press(screen.getByLabelText(field));
  await fireEvent.press(screen.getByRole('radio', { name: option }));
}

it('offline: the shift is queued once, keyed by its submission_key, and not sent', async () => {
  mockOnline = false;
  await render(<ShiftOutput />);
  await choose(/^Product/, 'Sachet water');
  await choose(/^Shift:/, 'Afternoon');
  await fireEvent.changeText(screen.getByLabelText('Good bags'), '300');
  // Sachets, as on the web: counted as bags, the waste would be 30 times too low.
  await fireEvent.changeText(screen.getByLabelText('Rejected sachets'), '4');
  await fireEvent.changeText(screen.getByLabelText('Film roll'), '24,5');
  await fireEvent.changeText(screen.getByLabelText('Outer bag'), '0');
  await choose(/^Film roll: lot used/, 'FILM-0071');
  await save();
  await waitFor(() => expect(mockBack).toHaveBeenCalled());
  expect(mockAdd).toHaveBeenCalledTimes(1);
  const [kind, item] = mockAdd.mock.calls[0] as unknown as [string, { method: string; path: string; key: string; body: Record<string, unknown> }];
  expect(kind).toBe('shift_production');
  expect(item).toMatchObject({ method: 'POST', path: '/water-factory/shifts', key: 'shift-key' });
  expect(item.body).toEqual({
    submission_key: 'shift-key', product_id: 601, shift_name: 'afternoon', produced_on: expect.stringMatching(/^\d{4}-\d\d-\d\d$/),
    good_quantity: 300, rejected_quantity: 4, film_lot_id: 71,
    materials: [{ product_id: 504, quantity: 24.5 }, { product_id: 506, quantity: 0 }],
  });
  expect(mockFlush).not.toHaveBeenCalled();
});

// Why: the server refuses a shift that leaves out a material (lead, 10:58), and
// an offline one would be refused hours later, when nobody remembers the figures.
it('asks for what is missing before keeping the shift', async () => {
  await render(<ShiftOutput />);
  await save();
  expect(screen.getByText('Choose the product.')).toBeTruthy();
  await choose(/^Product/, 'Sachet water');
  await save();
  expect(screen.getByText('Enter how many good bags were made.')).toBeTruthy();
  expect(screen.getAllByText('Enter the quantity used, or 0.')).toHaveLength(2);
  expect(mockAdd).not.toHaveBeenCalled();
});

it('forgets the materials of the first product when another is chosen', async () => {
  await render(<ShiftOutput />);
  await choose(/^Product/, 'Sachet water');
  await fireEvent.changeText(screen.getByLabelText('Film roll'), '24');
  await choose(/^Product/, 'Bottled water');
  await fireEvent.changeText(screen.getByLabelText('Good packs'), '120');
  await save();
  await waitFor(() => expect(mockBack).toHaveBeenCalled());
  expect(mockAdd).toHaveBeenCalledWith('shift_production', expect.objectContaining({ body: expect.objectContaining({ product_id: 602, materials: [] }) }));
  // Online: sent at once, then orders, batches and attention are read again.
  expect(mockFlush).toHaveBeenCalledTimes(1);
  expect(mockInvalidate).toHaveBeenCalledTimes(1);
});

it('says so when no product is set up for shifts', async () => {
  mockOptions = { ...mockOptions, products: [] };
  await render(<ShiftOutput />);
  expect(screen.getByText('No product to record')).toBeTruthy();
});
