import { StyleSheet, Text, View } from 'react-native';

import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Card } from './card';
import { Ionicons, type IconName } from './icon';

type StatTone = 'primary' | 'success' | 'warning' | 'danger' | 'info';

const TONE_COLORS: Record<StatTone, { bg: ThemeColor; fg: ThemeColor }> = {
  primary: { bg: 'primarySoft', fg: 'primary' },
  success: { bg: 'successSoft', fg: 'success' },
  warning: { bg: 'warningSoft', fg: 'warning' },
  danger: { bg: 'dangerSoft', fg: 'danger' },
  info: { bg: 'infoSoft', fg: 'info' },
};

interface StatCardProps {
  label: string;
  value: string;
  icon: IconName;
  tone?: StatTone;
  hint?: string;
  hintPositive?: boolean;
  onPress?: () => void;
  style?: object;
}

export function StatCard({
  label,
  value,
  icon,
  tone = 'primary',
  hint,
  hintPositive = true,
  onPress,
  style,
}: StatCardProps) {
  const { colors } = useTheme();
  const palette = TONE_COLORS[tone];

  return (
    <Card onPress={onPress} style={[styles.card, style]}>
      <View style={styles.topRow}>
        <View style={[styles.iconWrap, { backgroundColor: colors[palette.bg] }]}>
          <Ionicons name={icon} size={18} color={colors[palette.fg]} />
        </View>
        {onPress ? <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} /> : null}
      </View>
      <Text style={[styles.value, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={[styles.label, { color: colors.textSecondary }]} numberOfLines={1}>
        {label}
      </Text>
      {hint ? (
        <Text
          style={[
            styles.hint,
            { color: hintPositive ? colors.success : colors.danger },
          ]}
          numberOfLines={1}>
          {hint}
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    gap: 6,
    padding: Spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    fontSize: 21,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  label: {
    fontSize: 12,
    fontWeight: '500',
  },
  hint: {
    fontSize: 11,
    fontWeight: '600',
  },
});
