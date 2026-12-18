import type { ReactNode, Ref } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';

import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface TextFieldProps extends TextInputProps {
  ref?: Ref<TextInputInstance>;
  label: string;
  error?: string;
  hint?: string;
  /** Read aloud but not shown, when the row already names the field. */
  labelHidden?: boolean;
  leading?: ReactNode;
  trailing?: ReactNode;
}

// React 19: `ref` is an ordinary prop, so no forwardRef.
export function TextField({ ref, label, error, hint, labelHidden, leading, trailing, style, ...input }: TextFieldProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.field}>
      {labelHidden ? null : <Text style={[styles.label, { color: colors.text }]}>{label}</Text>}
      <View style={[styles.box, { backgroundColor: colors.surface, borderColor: error ? colors.danger : colors.border }]}>
        {leading}
        <TextInput
          ref={ref}
          placeholderTextColor={colors.textMuted}
          accessibilityLabel={label}
          style={[styles.input, { color: colors.text }, style]}
          {...input}
        />
        {trailing}
      </View>
      {error ? <Text style={[styles.error, { color: colors.danger }]} accessibilityLiveRegion="polite">{error}</Text> : null}
      {hint && !error ? <Text style={[styles.hint, { color: colors.textMuted }]}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: '800' },
  box: {
    minHeight: TouchTarget + 4,
    borderRadius: Radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  input: { flex: 1, fontSize: 16, paddingVertical: Spacing.md, textAlign: 'auto' },
  error: { fontSize: 13, fontWeight: '600' },
  hint: { fontSize: 12.5 },
});
