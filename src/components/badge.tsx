import { StyleSheet, View } from 'react-native';

import type { ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Text } from './text';

/** What a state means. The words always say it too: colour is never the only sign. */
export type Tone = 'good' | 'waiting' | 'problem' | 'neutral' | 'sand';

export function Badge({ label, tone = 'sand' }: { label: string; tone?: Tone }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.badge, { backgroundColor: colors[tone satisfies ThemeColor] }]}>
      <Text size={12.5} weight={500} color="onTint" numberOfLines={1}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 11, maxWidth: 190 },
});
