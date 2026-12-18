import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

interface SegmentedProps<T extends string> {
  label: string;
  options: { value: T; label: string; tone?: 'neutral' | 'danger' }[];
  value: T | undefined;
  onChange: (value: T) => void;
}

/** Pass / Fail, or any short choice (mockup 20). A "danger" option fills red when chosen. */
export function Segmented<T extends string>({ label, options, value, onChange }: SegmentedProps<T>) {
  const { colors } = useTheme();
  return (
    <View style={[styles.track, { backgroundColor: colors.surfaceAlt }]} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map(option => {
        const on = option.value === value;
        const danger = on && option.tone === 'danger';
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={`${label}: ${option.label}`}
            accessibilityState={{ selected: on }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, on && { backgroundColor: danger ? colors.danger : colors.surface }]}>
            <Text style={[styles.text, { color: danger ? colors.onPrimary : on ? colors.primary : colors.textSecondary }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', borderRadius: 12, padding: 3, gap: 3 },
  segment: { minWidth: 64, minHeight: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  text: { fontSize: 13, fontWeight: '800' },
});
