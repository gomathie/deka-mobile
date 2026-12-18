import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { todayIn } from '@/lib/format';

function subscribe(check: () => void) {
  const timer = setInterval(check, 60_000);
  const sub = AppState.addEventListener('change', check);
  return () => { clearInterval(timer); sub.remove(); };
}

/**
 * Today's date in the company's timezone, kept right while a screen stays
 * open. Called plainly during render, `todayIn` is worked out once by the
 * React Compiler and kept, so an app left open past midnight would judge
 * overdue invoices by yesterday's date.
 */
export function useToday(timeZone: string | null | undefined) {
  return useSyncExternalStore(subscribe, () => todayIn(timeZone));
}
