import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { I18nManager, Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Card } from '@/components/card';
import { Eyebrow } from '@/components/eyebrow';
import { Ionicons, type IconName } from '@/components/icon';
import { Screen } from '@/components/screen';
import { ErrorView, LoadingView } from '@/components/state-views';
import { HeroGradient, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { AttentionItem } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { formatMoney, formatTime } from '@/lib/format';
import { useApp, useServerQuery } from '@/state/app';

// Attention items open a screen of the app when one exists; others only inform.
const ATTENTION: Record<string, { icon: IconName; route?: string }> = {
  approvals: { icon: 'checkmark-done-circle-outline', route: '/approvals' },
  overdue_invoices: { icon: 'receipt-outline', route: '/work/invoices' },
  transfers_ready: { icon: 'swap-horizontal-outline', route: '/work/transfers' },
  batches_waiting: { icon: 'flask-outline', route: '/work/batches' },
};

function greetingKey(hour: number) {
  return hour < 12 ? 'home.morning' : hour < 18 ? 'home.afternoon' : 'home.evening';
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase()).join('');
}

export default function Home() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { api, access, profile, company } = useApp();
  const figures = useServerQuery(['today'], api.today, { enabled: Boolean(access.owner_home) });
  const attention = useServerQuery(['attention'], api.attention);
  const lang = i18n.language;
  const firstName = profile?.user.name.split(' ')[0] ?? '';
  const several = (profile?.companies.length ?? 0) > 1;

  const refresh = () => Promise.all([figures.refetch(), attention.refetch()]);
  const today = figures.data?.data.data;
  const money = (value?: string | null) => (today ? formatMoney(value, today.currency, lang) : '—');

  return (
    <Screen onRefresh={refresh} refreshing={figures.isRefetching || attention.isRefetching}>
      <View style={styles.top}>
        <Pressable
          disabled={!several}
          accessibilityRole={several ? 'button' : 'text'}
          onPress={() => router.push('/choose-company')}
          style={styles.companyRow}>
          <Text style={[styles.company, { color: colors.text }]} numberOfLines={1}>{company?.name}</Text>
          {several ? <Ionicons name="chevron-down" size={16} color={colors.textSecondary} /> : null}
        </Pressable>
        <Avatar initials={initials(profile?.user.name ?? '')} size={38} />
      </View>

      <View style={styles.greeting}>
        <Text style={[styles.hello, { color: colors.text }]} accessibilityRole="header">
          {t(greetingKey(new Date().getHours()), { name: firstName })}
        </Text>
        <Text style={[styles.sub, { color: colors.textSecondary }]}>{t('home.subtitle')}</Text>
      </View>

      {access.owner_home ? (
        figures.isPending ? (
          <LoadingView />
        ) : figures.error ? (
          <ErrorView message={errorText(t, figures.error)} onRetry={() => figures.refetch()} />
        ) : today ? (
          <View style={styles.figures}>
            <View style={[styles.hero, { backgroundImage: HeroGradient }]}>
              <Eyebrow color="#B7D8CD">{t('home.todaySales')}</Eyebrow>
              <Text style={styles.heroValue} accessibilityLabel={`${t('home.todaySales')}: ${money(today.sales)}`}>{money(today.sales)}</Text>
              <Text style={styles.heroNote}>
                {figures.data.fromCache
                  ? t('common.savedCopy', { time: formatTime(figures.data.savedAt, lang) })
                  : t('common.updatedAt', { time: formatTime(today.as_of, lang) })}
              </Text>
            </View>
            <View style={styles.grid}>
              {today.cash_in !== undefined ? <Tile label={t('home.cashIn')} value={money(today.cash_in)} icon="arrow-down-circle-outline" /> : null}
              {today.cash_out !== undefined ? <Tile label={t('home.cashOut')} value={money(today.cash_out)} icon="arrow-up-circle-outline" /> : null}
            </View>
            {today.owed_to_you !== undefined ? (
              <View style={[styles.owed, { backgroundColor: colors.ink }]}>
                <View style={styles.owedText}>
                  <Text style={[styles.owedLabel, { color: colors.onInkSecondary }]}>{t('home.owedToYou')}</Text>
                  <Text style={[styles.owedValue, { color: colors.onInk }]}>{money(today.owed_to_you)}</Text>
                </View>
                <Ionicons name="wallet-outline" size={26} color={colors.onInkSecondary} />
              </View>
            ) : null}
          </View>
        ) : null
      ) : null}

      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.text }]} accessibilityRole="header">{t('home.needsAttention')}</Text>
        {attention.isPending ? (
          <LoadingView />
        ) : attention.error ? (
          <ErrorView message={errorText(t, attention.error)} onRetry={() => attention.refetch()} />
        ) : attention.data?.data.data.length ? (
          attention.data.data.data.map(item => <AttentionRow key={item.id} item={item} />)
        ) : (
          <Card style={styles.clear}>
            <View style={[styles.clearIcon, { backgroundColor: colors.successSoft }]}>
              <Ionicons name="checkmark" size={20} color={colors.success} />
            </View>
            <View style={styles.flex}>
              <Text style={[styles.rowTitle, { color: colors.text }]}>{t('home.allClear')}</Text>
              <Text style={[styles.rowSub, { color: colors.textSecondary }]}>{t('home.allClearBody')}</Text>
            </View>
          </Card>
        )}
      </View>
    </Screen>
  );
}

function Tile({ label, value, icon }: { label: string; value: string; icon: IconName }) {
  const { colors } = useTheme();
  return (
    <Card style={styles.tile}>
      <Ionicons name={icon} size={20} color={colors.primary} />
      <Text style={[styles.tileLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.tileValue, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    </Card>
  );
}

function AttentionRow({ item }: { item: AttentionItem }) {
  const { colors } = useTheme();
  const meta = ATTENTION[item.type] ?? { icon: 'alert-circle-outline' as IconName };
  const route = meta.route;
  return (
    <Card onPress={route ? () => router.push(route as never) : undefined} style={styles.row}>
      <View style={[styles.rowIcon, { backgroundColor: colors.warningSoft }]}>
        <Ionicons name={meta.icon} size={20} color={colors.warning} />
      </View>
      <Text style={[styles.rowTitle, styles.flex, { color: colors.text }]}>{item.label}</Text>
      <View style={[styles.count, { backgroundColor: colors.warningSoft }]}>
        <Text style={[styles.countText, { color: colors.warning }]}>{item.count}</Text>
      </View>
      {route ? <Ionicons name="chevron-forward" size={18} color={colors.textMuted} style={I18nManager.isRTL ? styles.flip : undefined} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md },
  companyRow: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1, minHeight: 44 },
  company: { fontSize: 14, fontWeight: '800' },
  greeting: { gap: 4 },
  hello: { fontSize: 26, fontWeight: '800', letterSpacing: -0.8 },
  sub: { fontSize: 14 },
  figures: { gap: Spacing.md },
  hero: { borderRadius: Radius.lg + 4, padding: Spacing.xl, gap: 6, backgroundColor: '#197A69' },
  heroValue: { color: '#FFFFFF', fontSize: 34, fontWeight: '800', letterSpacing: -1.2, fontVariant: ['tabular-nums'] },
  heroNote: { color: '#B7D8CD', fontSize: 12.5 },
  grid: { flexDirection: 'row', gap: Spacing.md },
  tile: { flex: 1, gap: 6 },
  tileLabel: { fontSize: 12.5, fontWeight: '600' },
  tileValue: { fontSize: 19, fontWeight: '800', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  owed: { borderRadius: Radius.lg, padding: Spacing.lg, flexDirection: 'row', alignItems: 'center' },
  owedText: { flex: 1, gap: 4 },
  owedLabel: { fontSize: 12.5, fontWeight: '700' },
  owedValue: { fontSize: 22, fontWeight: '800', letterSpacing: -0.6, fontVariant: ['tabular-nums'] },
  section: { gap: Spacing.sm },
  sectionTitle: { fontSize: 17, fontWeight: '800', marginTop: Spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.md },
  rowIcon: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 14.5, fontWeight: '700' },
  rowSub: { fontSize: 12.5, marginTop: 2 },
  count: { minWidth: 28, height: 28, borderRadius: 14, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  countText: { fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
  clear: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  clearIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  flip: { transform: [{ scaleX: -1 }] },
});
