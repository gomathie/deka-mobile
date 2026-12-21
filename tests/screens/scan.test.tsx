import { act, fireEvent, render, screen } from '@testing-library/react-native';

import Scan from '@/app/(app)/scan';
import { setupI18n } from '@/i18n';
import { en } from '@/i18n/en';
import type { Product, StockQuantity } from '@/lib/api';

const mockFind = jest.fn();
const mockPlaces = jest.fn();
const mockPush = jest.fn();
let mockScanned: (event: { data: string }) => Promise<void>;

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-camera', () => ({
  CameraView: (props: { onBarcodeScanned: typeof mockScanned }) => { mockScanned = props.onBarcodeScanned; return null; },
  useCameraPermissions: () => [{ granted: true, canAskAgain: true }, jest.fn()],
}));
jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: (path: string) => mockPush(path) } }));
jest.mock('@/components/offline-banner', () => ({ OfflineBanner: () => null, useBanner: () => false }));
jest.mock('@/state/app', () => ({
  useApp: () => ({ api: { productByBarcode: mockFind, quantities: mockPlaces }, access: { inventory: true, stock_count: true } }),
}));

const film = { id: 504, name: 'Sachet film roll', reference: 'SF-500', uom: { name: 'kg' } } as Product;
const row = (id: number, quantity: number, lot?: string) => ({
  id, quantity, location: { id: 1, name: 'Stock', full_name: 'Main warehouse/Stock' }, lot: lot ? { id, name: lot } : null,
}) as unknown as StockQuantity;
const scan = (data: string) => act(async () => { await mockScanned({ data }); });

beforeAll(() => { setupI18n('en'); });
beforeEach(() => { mockFind.mockReset(); mockPlaces.mockReset(); mockPush.mockReset(); });

it('opens the count of the only place at once, with the unit', async () => {
  mockFind.mockResolvedValue({ data: [film] });
  mockPlaces.mockResolvedValue({ data: [row(9005, 190)] });
  await render(<Scan />);
  await scan('6001234500048');
  expect(screen.getByText('190 kg')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: en.scan.countIt }));
  expect(mockPush).toHaveBeenCalledWith('/count/9005?product=504&uom=kg');
});

// Why: the app may not guess between two lots in one place (lead, 2026-12-20 04:28).
it('names each lot and lets the person choose which one to count', async () => {
  mockFind.mockResolvedValue({ data: [film] });
  mockPlaces.mockResolvedValue({ data: [row(9005, 190, 'FILM-0071'), row(9007, 120, 'FILM-0072')] });
  await render(<Scan />);
  await scan('6001234500048');
  expect(screen.getByText('Lot: FILM-0071')).toBeTruthy();
  expect(screen.getByText('Lot: FILM-0072')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: en.scan.countIt }));
  expect(mockPush).toHaveBeenCalledWith('/product/504');
});

// Why: DEKA does not keep barcodes unique, so the first match may be the wrong product.
it('lets the person choose when two products have the same code', async () => {
  mockFind.mockResolvedValue({ data: [film, { id: 501, name: 'Packing tape', reference: 'PT-100', uom: { name: 'rolls' } }] });
  mockPlaces.mockResolvedValue({ data: [row(9001, 24)] });
  await render(<Scan />);
  await scan('6001234500925');
  expect(screen.getByText(en.scan.several)).toBeTruthy();
  expect(mockPlaces).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: /Packing tape/ }));
  expect(mockPlaces).toHaveBeenCalledWith(501);
  expect(screen.getByText('24 rolls')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: en.scan.countIt }));
  expect(mockPush).toHaveBeenCalledWith('/count/9001?product=501&uom=rolls');
});

// Why: the camera reports one code many times a second.
it('looks a code up once, and again only after a failure', async () => {
  mockFind.mockResolvedValueOnce({ data: [] }).mockRejectedValueOnce(new TypeError('Network request failed')).mockResolvedValueOnce({ data: [] });
  await render(<Scan />);
  await scan('111');
  await scan('111');
  expect(mockFind).toHaveBeenCalledTimes(1);
  await scan('222');
  expect(screen.getByText(en.common.noConnection)).toBeTruthy();
  await scan('222');
  expect(mockFind).toHaveBeenCalledTimes(3);
});
