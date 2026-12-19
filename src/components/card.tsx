import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

import { Text } from './text';

/** A white block on the cream page. No shadow and no border: cheap phones, and the colour is enough. */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return <View style={[styles.card, { backgroundColor: colors.surface }, style]}>{children}</View>;
}

/** A heading above a list or a card, with a short note on the other side. */
export function Heading({ children, note }: { children: string; note?: string }) {
  return (
    <View style={styles.heading}>
      <Text size={17} weight={600} face="title" accessibilityRole="header" style={styles.flex}>{children}</Text>
      {note ? <Text size={13} color="textSecondary">{note}</Text> : null}
    </View>
  );
}

/** The quiet line under a list: how old the copy is, or a hint. */
export function Hint({ children, danger }: { children: string; danger?: boolean }) {
  return <Text size={13} color={danger ? 'danger' : 'textSecondary'} style={styles.hint}>{children}</Text>;
}

const styles = StyleSheet.create({
  card: { borderRadius: 26, padding: 16 },
  heading: { flexDirection: 'row', alignItems: 'baseline', gap: 12, marginHorizontal: 6, marginTop: 4 },
  flex: { flex: 1 },
  hint: { textAlign: 'center', marginHorizontal: 6 },
});
