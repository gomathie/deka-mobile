import type { ReactNode, Ref } from 'react';
import { StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';

import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Text, useFont } from './text';

interface TextFieldProps extends TextInputProps {
  ref?: Ref<TextInputInstance>;
  label: string;
  error?: string;
  hint?: string;
  /** The amount of a payment or an expense: 72 high with a 34 px number. */
  big?: boolean;
  /** The currency in front of an amount. */
  prefix?: string;
  /** The unit after a quantity. */
  suffix?: string;
  trailing?: ReactNode;
}

// React 19: `ref` is an ordinary prop, so no forwardRef.
export function TextField({ ref, label, error, hint, big, prefix, suffix, trailing, style, multiline, ...input }: TextFieldProps) {
  const { colors } = useTheme();
  const bodyFont = useFont(400);
  const titleFont = useFont(600, 'title');
  return (
    <View style={styles.field}>
      <Text size={14} weight={500} style={styles.label}>{label}</Text>
      <View
        style={[
          styles.box,
          { backgroundColor: colors.surface, minHeight: big ? 72 : 54 },
          multiline && styles.boxMultiline,
          error ? { borderColor: colors.danger } : null,
        ]}>
        {prefix ? <Text size={big ? 20 : 15} color="textSecondary">{prefix}</Text> : null}
        <TextInput
          ref={ref}
          placeholderTextColor={colors.textSecondary}
          accessibilityLabel={label}
          multiline={multiline}
          maxFontSizeMultiplier={big ? 1.2 : 1.6}
          style={[styles.input, big ? [titleFont, styles.big] : bodyFont, { color: colors.text }, multiline && styles.multiline, style]}
          {...input}
        />
        {suffix ? <Text color="textSecondary">{suffix}</Text> : null}
        {trailing}
      </View>
      {error || hint ? <Text size={13} color={error ? 'danger' : 'textSecondary'} style={styles.label} accessibilityLiveRegion={error ? 'polite' : 'none'}>{error ?? hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 7 },
  label: { marginHorizontal: 6 },
  // The border is always there, so a field does not move when it turns red.
  box: { borderRadius: Radius.field, borderWidth: 2, borderColor: 'transparent', flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 },
  boxMultiline: { alignItems: 'flex-start' },
  input: { flex: 1, minWidth: 0, fontSize: 16, paddingVertical: 12, paddingHorizontal: 0 },
  big: { fontSize: 34, fontVariant: ['tabular-nums'], paddingVertical: 6 },
  multiline: { minHeight: 88, textAlignVertical: 'top' },
});
