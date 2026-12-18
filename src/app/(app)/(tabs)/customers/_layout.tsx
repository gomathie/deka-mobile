import { Stack } from 'expo-router';

import { useTheme } from '@/hooks/use-theme';

// Work lists live inside the Work tab so the bottom bar stays on them
// (lead's review, 2026-12-18: bottom navigation on every main screen).
// Forms and detail screens open above the tabs, from the (app) stack.
export default function WorkLayout() {
  const { colors } = useTheme();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />;
}
