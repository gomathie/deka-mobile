import { Children, isValidElement, type ReactNode } from 'react';
import { I18nManager, Pressable, StyleSheet, Text, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Badge, type BadgeTone } from './badge';
import { Ionicons, type IconName } from './icon';

/** A white card holding rows separated by thin lines (mockup lists 06, 10, 13, 17, 18). */
export function List({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <View style={[styles.list, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {rows.map((row, i) => (
        <View key={row.key ?? i} style={i > 0 ? [styles.divider, { borderTopColor: colors.border }] : undefined}>
          {row}
        </View>
      ))}
    </View>
  );
}

interface ListRowProps {
  title: string;
  subtitle?: string;
  /** A figure or quantity, right aligned in tabular digits. */
  value?: string;
  valueNote?: string;
  chip?: { label: string; tone: BadgeTone };
  icon?: IconName;
  iconTone?: 'primary' | 'warning' | 'info';
  onPress?: () => void;
  trailing?: ReactNode;
  accessibilityLabel?: string;
}

export function ListRow({ title, subtitle, value, valueNote, chip, icon, iconTone = 'primary', onPress, trailing, accessibilityLabel }: ListRowProps) {
  const { colors } = useTheme();
  const tint = { primary: [colors.surfaceAlt, colors.primary], warning: [colors.warningSoft, colors.warning], info: [colors.infoSoft, colors.info] }[iconTone];
  const body = (
    <>
      {icon ? (
        <View style={[styles.icon, { backgroundColor: tint[0] }]}>
          <Ionicons name={icon} size={18} color={tint[1]} />
        </View>
      ) : null}
      <View style={styles.main}>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={[styles.subtitle, { color: colors.textSecondary }]} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {value !== undefined || chip || valueNote ? (
        <View style={styles.right}>
          {value !== undefined ? <Text style={[styles.value, { color: colors.text }]} numberOfLines={1}>{value}</Text> : null}
          {valueNote ? <Text style={[styles.note, { color: colors.textMuted }]}>{valueNote}</Text> : null}
          {chip ? <Badge label={chip.label} tone={chip.tone} /> : null}
        </View>
      ) : null}
      {trailing}
      {onPress && !trailing ? (
        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} style={I18nManager.isRTL ? styles.flip : undefined} />
      ) : null}
    </>
  );
  if (!onPress) return <View style={styles.row}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? [title, subtitle, value, chip?.label].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceAlt }]}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { borderRadius: Radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  divider: { borderTopWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg, paddingVertical: 13, minHeight: 64 },
  icon: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  main: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontSize: 14.5, fontWeight: '800' },
  subtitle: { fontSize: 12.5 },
  right: { alignItems: 'flex-end', gap: 4, flexShrink: 0 },
  value: { fontSize: 14.5, fontWeight: '800', fontVariant: ['tabular-nums'] },
  note: { fontSize: 11.5 },
  flip: { transform: [{ scaleX: -1 }] },
});
