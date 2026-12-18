import { act, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { useToday } from '@/lib/use-today';

function Today() {
  return <Text testID="today">{useToday('Africa/Accra')}</Text>;
}

afterEach(() => jest.useRealTimers());

// Tabs stay open for days; a date kept from the first render would show
// yesterday's overdue invoices (found with the sign-in fault, 2026-12-19).
it('moves to the new day while the screen stays open', async () => {
  jest.useFakeTimers({ now: new Date('2026-12-18T23:59:30Z') });
  await render(<Today />);
  expect(screen.getByTestId('today')).toHaveTextContent('2026-12-18');
  await act(async () => { jest.advanceTimersByTime(60_000); });
  expect(screen.getByTestId('today')).toHaveTextContent('2026-12-19');
});
