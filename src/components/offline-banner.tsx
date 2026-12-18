import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useApp } from '@/state/app';

import { Ionicons } from './icon';

/**
 * Shown at the top of every screen while offline, and while something could
 * not be sent (lead's review, 2026-12-18). Tapping it opens the outbox.
 */
export function OfflineBanner() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { online, outbox, status } = useApp();
  if (status !== 'ready') return null;
  const waiting = outbox.filter(item => item.state === 'waiting').length;
  const refused = outbox.filter(item => item.state === 'refused').length;
  if (online && !refused) return null;
  const offlineText = waiting ? t('offline.bannerWaiting', { count: waiting }) : t('offline.banner');
  const message = !online ? offlineText : t('offline.refusedBanner', { count: refused });
  const danger = online && refused > 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLiveRegion="polite"
      onPress={() => router.push('/outbox')}
      style={[styles.banner, { backgroundColor: danger ? colors.dangerSoft : colors.warningSoft }]}>
      <Ionicons name={danger ? 'alert-circle' : 'cloud-offline'} size={16} color={danger ? colors.danger : colors.warning} />
      <Text style={[styles.text, { color: danger ? colors.danger : colors.warning }]}>{message}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.lg, paddingVertical: 10 },
  text: { flex: 1, fontSize: 12.5, fontWeight: '700' },
});
