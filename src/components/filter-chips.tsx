import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Text } from './text';

interface FilterChipsProps {
  options: { label: string; value: string }[];
  value: string;
  onChange: (value: string) => void;
}

/** The choices at the foot of a list's charcoal header. They scroll sideways when the words are long. */
export function FilterChips({ options, value, onChange }: FilterChipsProps) {
  const { colors } = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.row}>
      {options.map(option => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [styles.chip, active && { backgroundColor: colors.accent }, pressed && styles.pressed]}>
            <Text weight={500} color={active ? 'onAccent' : 'onHeader'}>{option.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { marginHorizontal: -20, marginBottom: -6 },
  row: { gap: 4, paddingHorizontal: 16 },
  chip: { minHeight: TouchTarget, paddingHorizontal: 15, borderRadius: 22, justifyContent: 'center' },
  pressed: { opacity: 0.8 },
});
