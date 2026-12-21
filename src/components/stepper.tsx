import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

import { Ionicons } from './icon';
import { Text, useFont } from './text';

interface StepperProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** 'big' has 64 px buttons, for gloved hands on the floor (lead's review, 2026-12-18). */
  size?: 'big' | 'small';
  step?: number;
  decimals?: boolean;
  error?: string;
  hint?: string;
}

/**
 * Minus, the number, plus. Tapping the number opens the number keys: counting
 * to 320 with plus is slow (lead, 2026-12-19). The app keeps what the person
 * entered as text and the server checks it; nothing is computed from it here
 * except the plus and minus step.
 */
export function Stepper({ label, value, onChange, size = 'big', step = 1, decimals = false, error, hint }: StepperProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const font = useFont(600, 'title');
  const big = size === 'big';
  const current = Number(value.replace(',', '.'));
  const bump = (delta: number) => {
    const base = Number.isFinite(current) ? current : 0;
    const next = Math.max(0, Math.round((base + delta) * 1000) / 1000);
    onChange(String(next));
  };
  const box = big ? styles.big : styles.small;
  return (
    <View style={styles.field}>
      <Text size={14} weight={500} style={styles.label}>{label}</Text>
      <View style={[styles.row, { backgroundColor: colors.surface, padding: big ? 10 : 6 }, error ? { borderColor: colors.danger } : null]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.less', { label })}
          onPress={() => bump(-step)}
          style={({ pressed }) => [box, styles.button, { backgroundColor: colors.background }, pressed && styles.pressed]}>
          <Ionicons name="remove" size={26} color={colors.text} />
        </Pressable>
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={text => onChange(text.replace(decimals ? /[^0-9.,]/g : /[^0-9]/g, ''))}
          keyboardType={decimals ? 'decimal-pad' : 'number-pad'}
          selectTextOnFocus
          maxFontSizeMultiplier={1.2}
          style={[styles.value, font, { fontSize: big ? 42 : 24, color: colors.text }]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.more', { label })}
          onPress={() => bump(step)}
          style={({ pressed }) => [box, styles.button, { backgroundColor: colors.accent }, pressed && styles.pressed]}>
          <Ionicons name="add" size={26} color={colors.onAccent} />
        </Pressable>
      </View>
      {error || hint ? <Text size={13} color={error ? 'danger' : 'textSecondary'} style={styles.label} accessibilityLiveRegion={error ? 'polite' : 'none'}>{error ?? hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 7 },
  label: { marginHorizontal: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 24, borderWidth: 2, borderColor: 'transparent' },
  button: { alignItems: 'center', justifyContent: 'center' },
  big: { width: 64, height: 64, borderRadius: 18 },
  small: { width: 48, height: 48, borderRadius: 18 },
  value: { flex: 1, minWidth: 0, textAlign: 'center', fontVariant: ['tabular-nums'], paddingVertical: 0, paddingHorizontal: 0 },
  pressed: { opacity: 0.75 },
});
