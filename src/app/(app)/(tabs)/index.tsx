import { router, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Heading } from '@/components/card';
import { Figure, Header } from '@/components/header';
import { DirectionIcon, Ionicons, type IconName } from '@/components/icon';
import { ItemCard } from '@/components/list';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { Text } from '@/components/text';
import { WorkGrid } from '@/components/work-grid';
import { Radius, TouchTarget, type ThemeColor } from '@/constants/theme';
import { useCounts } from '@/hooks/use-counts';
import { useTheme } from '@/hooks/use-theme';
import type { AttentionItem } from '@/lib/api';
import { newActions, splitAreas } from '@/lib/areas';
import { attentionLook } from '@/lib/attention';
import { formatMoney, formatTime } from '@/lib/format';
import { RequestError } from '@/lib/session';
import { useApp, useServerQuery } from '@/state/app';

function greetingKey(hour: number) {
  return hour < 12 ? 'home.morning' : hour < 18 ? 'home.afternoon' : 'home.evening';
}

// Two Homes. Someone with the Overview sees today's figures and what needs
// them. Everyone else gets what waits for them and their work: the server
// answers 403 to both reads without the Overview (lead, 2026-12-19 11:30).
export default function Home() {
  const { access } = useApp();
  return access.owner_home ? <OwnerHome /> : <WorkerHome />;
}

function TopBar() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { profile, company } = useApp();
  const several = (profile?.companies.length ?? 0) > 1;
  return (
    <View style={styles.top}>
      <Pressable
        disabled={!several}
        accessibilityRole={several ? 'button' : 'text'}
        onPress={() => router.push('/choose-company')}
        style={({ pressed }) => [styles.company, { backgroundColor: colors.headerControl }, pressed && styles.pressed]}>
        <Text weight={500} color="onHeader" numberOfLines={1} style={styles.shrink}>{company?.name}</Text>
        {several ? <Ionicons name="chevron-down" size={18} color={colors.onHeaderSoft} /> : null}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={t('more.title')} onPress={() => router.push('/more')} style={({ pressed }) => pressed && styles.pressed}>
        <Avatar name={profile?.user.name ?? ''} />
      </Pressable>
    </View>
  );
}

function Greeting() {
  const { t } = useTranslation();
  const { profile } = useApp();
  return <Header title={t(greetingKey(new Date().getHours()), { name: profile?.user.name.split(' ')[0] ?? '' })} subtitle={t('home.subtitle')} />;
}

function OwnerHome() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { api, access } = useApp();
  const figures = useServerQuery(['today'], api.today);
  const attention = useServerQuery(['attention'], api.attention);
  const lang = i18n.language;
  const today = figures.data?.data.data;
  const actions = newActions(access);
  const may = (key: 'payment' | 'expense') => actions.find(action => action.key === key);
  const refresh = () => Promise.all([figures.refetch(), attention.refetch()]);

  // The right was taken away since sign-in: the other Home, not an error.
  if (figures.error instanceof RequestError && figures.error.status === 403) return <WorkerHome />;

  const money = (value?: string | null) => formatMoney(value, today?.currency ?? '', lang);
  const items = attention.data?.data.data ?? [];
  const buttons = [
    { action: may('payment'), label: t('invoices.recordPayment'), bg: 'accent', fg: 'onAccent' },
    { action: may('expense'), label: t('expense.title'), bg: 'headerControl', fg: 'onHeader' },
  ].filter((b): b is typeof b & { action: NonNullable<typeof b.action> } => b.action !== undefined);

  return (
    <Screen
      onRefresh={refresh}
      refreshing={figures.isRefetching || attention.isRefetching}
      header={
        <>
          <TopBar />
          {/* A figure the server left out is one this person may not see: it is not shown, not even as 0. */}
          {today?.sales != null ? <Figure label={t('home.todaySales')} amount={today.sales} currency={today.currency} size={56} /> : <Greeting />}
          {today ? (
            <Text size={13} color="onHeaderSoft" style={styles.asOf}>
              {figures.data?.fromCache
                ? t('common.savedCopy', { time: formatTime(figures.data.savedAt, lang) })
                : t('common.updatedAt', { time: formatTime(today.as_of, lang) })}
            </Text>
          ) : null}
          {buttons.length ? (
            <View style={styles.row}>
              {buttons.map(({ action, label, bg, fg }) => (
                <Pressable key={action.key} accessibilityRole="button" onPress={() => router.push(action.href)} style={({ pressed }) => [styles.quick, { backgroundColor: colors[bg as ThemeColor] }, pressed && styles.pressed]}>
                  <Text weight={600} color={fg as ThemeColor} style={styles.centre}>{label}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </>
      }>
      {figures.isPending ? (
        <LoadingView rows={2} />
      ) : figures.error ? (
        <ErrorView error={figures.error} onRetry={() => figures.refetch()} />
      ) : today ? (
        <>
          {today.cash_in != null || today.cash_out != null ? (
            <View style={styles.row}>
              {today.cash_in != null ? <Cash label={t('home.cashIn')} value={money(today.cash_in)} icon="arrow-down" /> : null}
              {today.cash_out != null ? <Cash label={t('home.cashOut')} value={money(today.cash_out)} icon="arrow-up" /> : null}
            </View>
          ) : null}
          {today.owed_to_you != null ? <Owed value={money(today.owed_to_you)} onPress={access.accounting ? () => router.push('/customers') : undefined} /> : null}
        </>
      ) : null}

      <Heading>{t('home.needsAttention')}</Heading>
      {attention.isPending ? (
        <LoadingView rows={2} />
      ) : attention.error ? (
        <ErrorView error={attention.error} onRetry={() => attention.refetch()} />
      ) : items.length ? (
        <AttentionTiles items={items} />
      ) : (
        <EmptyState icon="checkmark" tone="good" title={t('home.allClear')} message={t('home.allClearBody')} />
      )}
    </Screen>
  );
}

// Sand for both: money going out is not a warning (lead, 2026-12-19 11:30).
function Cash({ label, value, icon }: { label: string; value: string; icon: IconName }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.cash, { backgroundColor: colors.sand }]} accessible accessibilityLabel={`${label}: ${value}`}>
      <View style={styles.cashTop}>
        <Text size={14} weight={500} color="onTint" style={styles.shrink}>{label}</Text>
        <Ionicons name={icon} size={20} color={colors.onTint} />
      </View>
      <Text size={23} weight={600} face="title" color="onTint" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>{value}</Text>
    </View>
  );
}

function Owed({ value, onPress }: { value: string; onPress?: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const label = t('home.owedToYou');
  return (
    <Pressable
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={`${label}: ${value}`}
      onPress={onPress}
      style={({ pressed }) => [styles.owed, { backgroundColor: colors.surface }, pressed && styles.pressed]}>
      <View style={styles.flex}>
        <Text size={14} weight={500} color="textSecondary">{label}</Text>
        <Text size={26} weight={600} face="title" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>{value}</Text>
      </View>
      {onPress ? <View style={[styles.owedGo, { backgroundColor: colors.background }]}><DirectionIcon name="chevron-forward" size={20} color={colors.text} /></View> : null}
    </Pressable>
  );
}

function AttentionTiles({ items }: { items: AttentionItem[] }) {
  const { access } = useApp();
  const allowed = splitAreas(access).areas.map(area => area.key as string);
  const rows = items.reduce<AttentionItem[][]>((out, item, i) => {
    if (i % 2) out[out.length - 1].push(item);
    else out.push([item]);
    return out;
  }, []);
  return rows.map(row => (
    <View key={row[0].id} style={styles.row}>
      {row.map(item => <Attention key={item.id} item={item} allowed={allowed} />)}
    </View>
  ));
}

function Attention({ item, allowed }: { item: AttentionItem; allowed: string[] }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const look = attentionLook(item, allowed);
  const href = look.href as Href | undefined;
  return (
    <Pressable
      disabled={!href}
      accessibilityRole={href ? 'button' : 'text'}
      // The server's own sentence, which may say more than the short words on the tile.
      accessibilityLabel={`${item.label}: ${item.count}`}
      onPress={href ? () => router.push(href) : undefined}
      style={({ pressed }) => [styles.need, { backgroundColor: colors[look.bg] }, pressed && styles.pressed]}>
      <Text size={32} weight={600} face="title" color={look.fg}>{item.count}</Text>
      <Text size={14} weight={500} color={look.fg} style={styles.flex}>{look.words ? t(look.words) : item.label}</Text>
    </Pressable>
  );
}

function WorkerHome() {
  const { t } = useTranslation();
  const { access } = useApp();
  const { areas } = splitAreas(access);
  const counts = useCounts();
  const waiting = [
    { key: 'approvals', count: counts.approvals, icon: 'checkmark-done' as IconName, href: '/approvals' as Href },
    { key: 'batches', count: counts.batches, icon: 'flask-outline' as IconName, href: '/batches' as Href },
  ].filter(row => row.count);
  return (
    <Screen header={<><TopBar /><Greeting /></>}>
      {waiting.length ? <Heading>{t('home.needsAttention')}</Heading> : null}
      {waiting.map(({ key, count, icon, href }) => (
        <ItemCard
          key={key}
          icon={icon}
          tone="waiting"
          title={t(`home.waiting.${key}`)}
          accessibilityLabel={`${t(`home.waiting.${key}`)}: ${count}`}
          onPress={() => router.push(href)}
          trailing={<Text size={28} weight={600} face="title">{count}</Text>}
        />
      ))}
      {areas.length ? (
        <>
          <Heading>{t('work.title')}</Heading>
          <WorkGrid areas={areas} />
        </>
      ) : (
        <EmptyState icon="grid-outline" title={t('common.nothingHere')} message={t('work.nothing')} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  company: { minHeight: TouchTarget, borderRadius: 22, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  shrink: { flexShrink: 1 },
  asOf: { marginTop: -8 },
  row: { flexDirection: 'row', gap: 10 },
  quick: { flex: 1, minHeight: 50, borderRadius: 18, paddingHorizontal: 10, paddingVertical: 6, alignItems: 'center', justifyContent: 'center' },
  centre: { textAlign: 'center' },
  cash: { flex: 1, borderRadius: Radius.card, paddingHorizontal: 16, paddingVertical: 13, gap: 6 },
  cashTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  owed: { borderRadius: Radius.card, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  owedGo: { width: 44, height: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  need: { flex: 1, minHeight: 66, borderRadius: Radius.card, paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  pressed: { opacity: 0.8 },
});
