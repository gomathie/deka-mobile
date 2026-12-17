import { StyleSheet, Text, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatCompactCurrency } from '@/lib/format';

interface RevenueBarsProps {
  data: { label: string; value: number }[];
  currency?: string;
}

export function RevenueBars({ data, currency = 'USD' }: RevenueBarsProps) {
  const { colors } = useTheme();
  const max = Math.max(...data.map((point) => point.value), 1);
  const latest = data[data.length - 1];

  return (
    <View style={styles.container}>
      <View style={styles.bars}>
        {data.map((point, index) => {
          const isLast = index === data.length - 1;
          const heightPct = Math.max(8, (point.value / max) * 100);
          return (
            <View key={point.label} style={styles.barColumn}>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.bar,
                    {
                      height: `${heightPct}%`,
                      backgroundColor: isLast ? colors.primary : colors.primarySoft,
                    },
                  ]}
                />
              </View>
              <Text
                style={[
                  styles.label,
                  { color: isLast ? colors.text : colors.textSecondary },
                  isLast && styles.labelActive,
                ]}>
                {point.label}
              </Text>
            </View>
          );
        })}
      </View>
      {latest ? (
        <View style={[styles.summary, { backgroundColor: colors.surfaceAlt }]}>
          <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
            {latest.label} revenue
          </Text>
          <Text style={[styles.summaryValue, { color: colors.text }]}>
            {formatCompactCurrency(latest.value, currency)}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.md,
  },
  bars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.sm,
    height: 136,
  },
  barColumn: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    height: '100%',
  },
  barTrack: {
    flex: 1,
    width: '100%',
    justifyContent: 'flex-end',
  },
  bar: {
    width: '100%',
    borderTopLeftRadius: Radius.sm,
    borderTopRightRadius: Radius.sm,
    minHeight: 6,
  },
  label: {
    fontSize: 11,
    fontWeight: '500',
  },
  labelActive: {
    fontWeight: '700',
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
  },
  summaryLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  summaryValue: {
    fontSize: 15,
    fontWeight: '700',
  },
});
