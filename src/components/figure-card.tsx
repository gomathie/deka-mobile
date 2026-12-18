import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Eyebrow } from './eyebrow';

interface FigureCardProps {
  eyebrow: string;
  value: string;
  /** Smaller value text, for a reference such as "WH/IN/0014" rather than an amount. */
  compact?: boolean;
  sub?: string;
  chip?: ReactNode;
  pairs?: { label: string; value: string; alert?: boolean }[];
  children?: ReactNode;
}

/** The dark header card of every detail screen: the key figure first (lead's review). */
export function FigureCard({ eyebrow, value, compact, sub, chip, pairs, children }: FigureCardProps) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.ink }]}>
      <View style={styles.top}>
        <Eyebrow color={colors.onInkSecondary}>{eyebrow}</Eyebrow>
        {chip}
      </View>
      <Text style={[compact ? styles.compact : styles.value, { color: colors.onInk }]} accessibilityLabel={`${eyebrow}: ${value}`}>{value}</Text>
      {sub ? <Text style={[styles.sub, { color: colors.onInkSecondary }]}>{sub}</Text> : null}
      {pairs?.length ? (
        <View style={styles.pairs}>
          {pairs.map(pair => (
            <View key={pair.label} style={styles.pair}>
              <Text style={[styles.pairLabel, { color: colors.onInkSecondary }]}>{pair.label}</Text>
              <Text style={[styles.pairValue, { color: pair.alert ? '#F6B8B2' : colors.onInk }]}>{pair.value}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.lg + 2, padding: Spacing.xl, gap: 4 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  value: { fontSize: 32, fontWeight: '800', letterSpacing: -1, fontVariant: ['tabular-nums'], marginTop: 4 },
  compact: { fontSize: 24, fontWeight: '800', letterSpacing: -0.6, marginTop: 4 },
  sub: { fontSize: 12.5 },
  pairs: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.md },
  pair: { flex: 1, borderRadius: 11, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: 'rgba(255,255,255,0.08)', gap: 2 },
  pairLabel: { fontSize: 11 },
  pairValue: { fontSize: 13.5, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
