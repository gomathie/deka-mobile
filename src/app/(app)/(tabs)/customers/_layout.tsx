import { Stack } from 'expo-router';

import { useTheme } from '@/hooks/use-theme';

// The customer list and one customer, inside the tabs so the bottom bar stays
// (lead's review, 2026-12-18: bottom navigation on every main screen).
export default function CustomersLayout() {
  const { colors } = useTheme();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />;
}
