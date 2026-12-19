import { Pressable, StyleSheet, View } from 'react-native';

import { TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import type { Tone } from './badge';
import { Text } from './text';

interface SegmentedProps<T extends string> {
  label: string;
  /** The tone is what the choice means once made: Pass is good, Fail is a problem. */
  options: { value: T; label: string; tone: Tone }[];
  value: T | undefined;
  onChange: (value: T) => void;
}

/** Pass or Fail, or any short choice, 48 high for gloves. */
export function Segmented<T extends string>({ label, options, value, onChange }: SegmentedProps<T>) {
  const { colors } = useTheme();
  return (
    <View style={[styles.track, { backgroundColor: colors.background }]} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map(option => {
        const on = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={`${label}: ${option.label}`}
            accessibilityState={{ selected: on, checked: on }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, on && { backgroundColor: colors[option.tone] }]}>
            <Text size={14} weight={600} color={on ? 'onTint' : 'textSecondary'}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', borderRadius: 17, padding: 3 },
  segment: { minWidth: 54, minHeight: TouchTarget, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
});
