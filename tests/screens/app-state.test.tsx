import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

import { AppProvider, useApp } from '@/state/app';

// The real app state and the real session, with only the phone and the
// network replaced. Screen tests replace useApp, so they cannot see a sign-in
// that works on the server but never reaches the screen (found on the owner's
// phone, 2026-12-19).
const mockStore = new Map<string, string>();
const mockSaved = new Map<string, unknown>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => mockStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => { mockStore.set(key, value); },
  deleteItemAsync: async (key: string) => { mockStore.delete(key); },
}));
jest.mock('expo-network', () => ({ useNetworkState: () => ({ isConnected: true, isInternetReachable: true }) }));
jest.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'en' }] }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'key' }));
jest.mock('@/lib/invoice-pdf', () => ({ clearInvoicePdfs: async () => {} }));
jest.mock('@/lib/db', () => ({
  getPref: async () => null,
  setPref: async () => {},
  sqliteCache: { read: async () => null, write: async (key: string, data: unknown) => { mockSaved.set(key, data); }, remove: async (key: string) => { mockSaved.delete(key); }, clear: async () => { mockSaved.clear(); } },
  sqliteQueueStore: { all: async () => [], add: async () => {}, update: async () => {}, remove: async () => {}, clear: async () => {} },
}));

const company = (id: number, name: string) => ({ id, name, currency: 'GHS' });
let mockCompanies = [company(7, 'Northstar Logistics')];
let mockExpired = false;
const answer = (status: number, body: unknown) => ({ ok: status < 400, status, json: async () => body });

beforeEach(() => {
  mockExpired = false;
  global.fetch = jest.fn(async (url: string) => {
    if (url.endsWith('/login')) return answer(200, { token: 'synthetic' });
    if (mockExpired) return answer(401, { message: 'Unauthenticated.' });
    if (url.endsWith('/me')) {
      return answer(200, {
        user: { id: 2, name: 'Ama Owusu', language: 'en' }, companies: mockCompanies,
        capabilities: { 7: { accounting: true }, 9: { procedures: true } },
      });
    }
    return answer(200, { data: [] });
  }) as unknown as typeof fetch;
});

function Probe() {
  const app = useApp();
  return (
    <>
      <Text testID="status">{app.status}</Text>
      <Text testID="who">{`${app.profile?.user.name ?? 'nobody'} / ${app.company?.name ?? 'none'} / ${Object.keys(app.access).join() || 'nothing'}`}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="in" onPress={() => void app.signIn('owner', 'example-only')} />
      <Pressable accessibilityRole="button" accessibilityLabel="choose 9" onPress={() => app.chooseCompany(9)} />
      <Pressable accessibilityRole="button" accessibilityLabel="expire" onPress={() => void app.session.request('/anything').catch(() => {})} />
      <Pressable accessibilityRole="button" accessibilityLabel="out" onPress={() => void app.signOut()} />
    </>
  );
}
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const status = (value: string) => waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent(value));

it('opens the app as soon as sign-in works, and returns to sign-in after signing out', async () => {
  await render(<AppProvider><Probe /></AppProvider>);
  await status('signed-out');
  await press('in');
  await status('ready');
  expect(screen.getByTestId('who')).toHaveTextContent('Ama Owusu / Northstar Logistics / accounting');
  // Kept for opening DEKA with no connection, and gone after signing out.
  expect(mockSaved.get('session')).toMatchObject({ company: 7, profile: { user: { id: 2 } } });
  await press('out');
  await status('signed-out');
  expect(screen.getByTestId('who')).toHaveTextContent('nobody / none / nothing');
  expect(mockSaved.size).toBe(0);
});

it('asks for the company when there are several, opens the one chosen, and a 401 returns to sign-in', async () => {
  mockCompanies = [company(7, 'Northstar Logistics'), company(9, 'Clearbrook Water')];
  await render(<AppProvider><Probe /></AppProvider>);
  await status('signed-out');
  await press('in');
  await status('choose-company');
  await press('choose 9');
  await status('ready');
  expect(screen.getByTestId('who')).toHaveTextContent('Ama Owusu / Clearbrook Water / procedures');
  mockExpired = true;
  await press('expire');
  await status('signed-out');
  await act(async () => {});
  expect(mockStore.size).toBe(0);
});
