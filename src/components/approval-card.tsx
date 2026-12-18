import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { I18nManager, StyleSheet, Text, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Approval } from '@/lib/api';
import { formatDate, formatMoney, localDate } from '@/lib/format';

import { Badge } from './badge';
import { Card } from './card';
import { Ionicons } from './icon';

export function ApprovalCard({ item }: { item: Approval }) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const lang = i18n.language;
  const isToday = item.requested_at.slice(0, 10) === localDate();
  return (
    <Card onPress={() => router.push(`/approvals/${item.type}/${item.id}` as never)} style={styles.card}>
      <View style={styles.top}>
        <Badge label={t(`approvals.types.${item.type}`)} tone="primary" />
        <Text style={[styles.when, { color: colors.textMuted }]}>
          {isToday ? new Intl.DateTimeFormat(lang, { hour: 'numeric', minute: '2-digit' }).format(new Date(item.requested_at)) : formatDate(item.requested_at, lang)}
        </Text>
      </View>
      <View style={styles.main}>
        <View style={styles.text}>
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>{item.title}</Text>
          <Text style={[styles.by, { color: colors.textSecondary }]}>{t('approvals.requestedBy', { name: item.requested_by })}</Text>
        </View>
        {item.amount ? <Text style={[styles.amount, { color: colors.text }]}>{formatMoney(item.amount, item.currency ?? '', lang)}</Text> : null}
      </View>
      <View style={[styles.line, { backgroundColor: colors.border }]} />
      <View style={styles.action}>
        <Text style={[styles.review, { color: colors.primary }]}>{t('approvals.review')}</Text>
        <Ionicons name="arrow-forward" size={16} color={colors.primary} style={I18nManager.isRTL ? styles.flip : undefined} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.md },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  when: { fontSize: 12, fontWeight: '600' },
  main: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md },
  text: { flex: 1, gap: 3 },
  title: { fontSize: 16, fontWeight: '800', letterSpacing: -0.2 },
  by: { fontSize: 13 },
  amount: { fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  line: { height: StyleSheet.hairlineWidth },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  review: { fontSize: 13.5, fontWeight: '800' },
  flip: { transform: [{ scaleX: -1 }] },
});
