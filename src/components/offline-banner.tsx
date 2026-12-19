import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/hooks/use-theme';
import { useApp } from '@/state/app';

import { Ionicons } from './icon';
import { Text } from './text';

/** Whether the strip at the top of every screen has something to say, and which. */
export function useBanner(): 'offline' | 'refused' | undefined {
  const { online, outbox, status } = useApp();
  if (status !== 'ready') return undefined;
  if (!online) return 'offline';
  return outbox.some(item => item.state === 'refused') ? 'refused' : undefined;
}

/**
 * Shown at the top of every screen while offline, and while something could
 * not be sent (lead's review, 2026-12-18). Tapping it opens the outbox. It
 * fills the strip behind the phone's clock, so it covers nothing.
 */
export function OfflineBanner() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { outbox } = useApp();
  const insets = useSafeAreaInsets();
  const kind = useBanner();
  if (!kind) return null;
  const waiting = outbox.filter(item => item.state === 'waiting').length;
  const refused = outbox.filter(item => item.state === 'refused').length;
  const offline = waiting ? t('offline.bannerWaiting', { count: waiting }) : t('offline.banner');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLiveRegion="polite"
      onPress={() => router.push('/outbox')}
      style={[styles.banner, { paddingTop: insets.top + 8, backgroundColor: kind === 'refused' ? colors.problem : colors.waiting }]}>
      <Ionicons name={kind === 'refused' ? 'alert-circle-outline' : 'cloud-offline-outline'} size={20} color={colors.onTint} />
      <Text size={14} weight={500} color="onTint" style={styles.text}>{kind === 'refused' ? t('offline.refusedBanner', { count: refused }) : offline}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingBottom: 10 },
  text: { flex: 1 },
});
