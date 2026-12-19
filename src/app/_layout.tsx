import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useBanner } from '@/components/offline-banner';
import { FONT_FILES } from '@/constants/fonts';
import { useTheme } from '@/hooks/use-theme';
import { AppProvider, useApp } from '@/state/app';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <Shell />
      </AppProvider>
    </SafeAreaProvider>
  );
}

function Shell() {
  const { colors, isDark } = useTheme();
  const { status } = useApp();
  const banner = useBanner();
  const segments = useSegments() as string[];
  // Fonts are in the app, so this is quick. If one fails, carry on with the
  // phone's own font: an app that opens plain is better than one that does not.
  const [loaded, fontError] = useFonts(FONT_FILES);
  const starting = status === 'starting' || (!loaded && !fontError);

  useEffect(() => {
    if (!starting) SplashScreen.hideAsync().catch(() => {});
  }, [starting]);

  if (starting) return null;

  const baseTheme = isDark ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      primary: colors.accent,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
      notification: colors.problem,
    },
  };

  // The clock and battery are white on the charcoal headers, and dark where
  // the strip behind them is light: under a banner, and on Work, which has no
  // charcoal header. Decided once here, because the screens under the bottom
  // bar all stay open and the last one drawn would win.
  const onLight = Boolean(banner) || (segments[2] === 'work' && !isDark);

  // The app shows only what the session allows; the server still refuses
  // anything else. Order matters: the first open screen is the landing one.
  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style={onLight ? 'dark' : 'light'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Protected guard={status === 'ready'}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Protected guard={status === 'ready' || status === 'choose-company'}>
          <Stack.Screen name="choose-company" />
        </Stack.Protected>
        <Stack.Protected guard={status === 'signed-out'}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}
