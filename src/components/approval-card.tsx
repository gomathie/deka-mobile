import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import type { Approval, ApprovalType } from '@/lib/api';
import { formatDay, formatMoney, formatTime, localDate } from '@/lib/format';

import type { IconName } from './icon';
import { Text } from './text';
import { Tile } from './tile';

const ICONS: Record<ApprovalType, IconName> = { expense: 'cash-outline', vehicle_booking: 'car-outline', purchase_order: 'cart-outline' };

/** One request in the list. The whole card opens it. */
export function ApprovalCard({ item }: { item: Approval }) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const lang = i18n.language;
  const isToday = localDate(new Date(item.requested_at)) === localDate();
  const type = t(`approvals.types.${item.type}`);
  const by = t('approvals.requestedBy', { name: item.requested_by });
  const amount = item.amount ? formatMoney(item.amount, item.currency ?? '', lang) : undefined;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[type, item.title, by, amount].filter(Boolean).join(', ')}
      onPress={() => router.push(`/approvals/${item.type}/${item.id}`)}
      style={({ pressed }) => [styles.card, { backgroundColor: colors.surface }, pressed && styles.pressed]}>
      <View style={styles.top}>
        <Tile icon={ICONS[item.type]} tone={item.type === 'vehicle_booking' ? 'neutral' : 'sand'} size={40} />
        <Text size={14} color="textSecondary" style={styles.flex}>{type}</Text>
        <Text size={13} color="textSecondary">{isToday ? formatTime(item.requested_at, lang) : formatDay(item.requested_at, lang)}</Text>
      </View>
      <View style={styles.main}>
        <View style={styles.flex}>
          <Text size={17} weight={600}>{item.title}</Text>
          <Text size={13} color="textSecondary">{by}</Text>
        </View>
        {amount ? <Text size={19} weight={600} style={styles.amount}>{amount}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 26, padding: 16, gap: 12 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  main: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  flex: { flex: 1, gap: 2 },
  amount: { textAlign: 'right', maxWidth: '48%' },
  pressed: { opacity: 0.8 },
});
