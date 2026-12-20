import { Children, isValidElement, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Badge, type Tone } from './badge';
import { DirectionIcon, type IconName } from './icon';
import { Text } from './text';
import { Tile } from './tile';

/** One quiet white card with thin lines, for long lists people read down (customers, products). */
export function List({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <View style={[styles.list, { backgroundColor: colors.surface }]}>
      {rows.map((row, i) => (
        <View key={row.key ?? i} style={i > 0 ? [styles.divider, { borderTopColor: colors.border }] : undefined}>
          {row}
        </View>
      ))}
    </View>
  );
}

interface RowProps {
  title: string;
  subtitle?: string;
  /** Someone's own words about this item, under the subtitle. */
  note?: string;
  /** A figure or quantity, at the end of the row. */
  value?: string;
  valueNote?: string;
  chip?: { label: string; tone: Tone };
  icon?: IconName;
  initials?: string;
  tone?: Tone;
  onPress?: () => void;
  trailing?: ReactNode;
  accessibilityLabel?: string;
}

function read({ title, subtitle, note, value, valueNote, chip }: RowProps) {
  return [title, subtitle, note, value, valueNote, chip?.label].filter(Boolean).join(', ');
}

// Names and document numbers are never cut: they go on to the next line.
// Two customers can share their first twenty letters, and half a number is no number.
function Words({ title, subtitle, note, weight }: { title: string; subtitle?: string; note?: string; weight: 500 | 600 }) {
  return (
    <View style={styles.main}>
      <Text weight={weight}>{title}</Text>
      {subtitle ? <Text size={13} color="textSecondary">{subtitle}</Text> : null}
      {note ? <Text size={14} weight={500}>{note}</Text> : null}
    </View>
  );
}

/** A row inside a List. */
export function ListRow(props: RowProps) {
  const { title, subtitle, note, value, valueNote, chip, icon, initials, tone, onPress, trailing, accessibilityLabel } = props;
  const { colors } = useTheme();
  const body = (
    <>
      {icon || initials ? <Tile icon={icon} initials={initials} tone={tone} size={40} /> : null}
      <Words title={title} subtitle={subtitle} note={note} weight={500} />
      {value !== undefined || valueNote || chip ? (
        <View style={styles.end}>
          {value !== undefined ? <Text weight={600} style={styles.endText}>{value}</Text> : null}
          {valueNote ? <Text size={13} color="textSecondary" style={styles.endText}>{valueNote}</Text> : null}
          {chip ? <Badge label={chip.label} tone={chip.tone} /> : null}
        </View>
      ) : null}
      {trailing}
      {onPress && !trailing ? <DirectionIcon name="chevron-forward" color={colors.textSecondary} /> : null}
    </>
  );
  if (!onPress) return <View style={styles.row}>{body}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? read(props)} onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      {body}
    </Pressable>
  );
}

/** A card of its own, for each thing that has a state: an invoice, a transfer, a batch. */
export function ItemCard(props: RowProps) {
  const { title, subtitle, note, value, chip, icon, initials, tone, onPress, trailing, accessibilityLabel } = props;
  const { colors } = useTheme();
  const body = (
    <>
      {icon || initials ? <Tile icon={icon} initials={initials} tone={tone} /> : null}
      <Words title={title} subtitle={subtitle} note={note} weight={600} />
      {value !== undefined || chip ? (
        <View style={[styles.end, styles.gap]}>
          {value !== undefined ? <Text weight={600} style={styles.endText}>{value}</Text> : null}
          {chip ? <Badge label={chip.label} tone={chip.tone} /> : null}
        </View>
      ) : null}
      {trailing}
    </>
  );
  const look = [styles.item, { backgroundColor: colors.surface }];
  if (!onPress) return <View style={look}>{body}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? read(props)} onPress={onPress} style={({ pressed }) => [look, pressed && styles.pressed]}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { borderRadius: Radius.card, paddingHorizontal: 14, paddingVertical: 2 },
  divider: { borderTopWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 62, paddingVertical: 10 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, borderRadius: 22, paddingVertical: 12, paddingHorizontal: 14 },
  main: { flex: 1, minWidth: 0, gap: 2 },
  end: { alignItems: 'flex-end', flexShrink: 0, maxWidth: '48%' },
  endText: { textAlign: 'right' },
  gap: { gap: 5 },
  pressed: { opacity: 0.7 },
});
