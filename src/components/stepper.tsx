import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Ionicons } from './icon';

interface StepperProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** 'big' is 64 px, for gloved hands on the floor (lead's review, 2026-12-18). */
  size?: 'big' | 'small';
  step?: number;
  decimals?: boolean;
}

/**
 * Minus, the number, plus. The number can also be typed. The app keeps what
 * the person entered as text and the server checks it; nothing is computed
 * from it here except the +/- step.
 */
export function Stepper({ label, value, onChange, size = 'big', step = 1, decimals = false }: StepperProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const big = size === 'big';
  const current = Number(value.replace(',', '.'));
  const bump = (delta: number) => {
    const base = Number.isFinite(current) ? current : 0;
    const next = Math.max(0, Math.round((base + delta) * 1000) / 1000);
    onChange(String(next));
  };
  const box = big ? styles.big : styles.small;
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.less', { label })}
        onPress={() => bump(-step)}
        style={({ pressed }) => [box, styles.button, { backgroundColor: colors.surface, borderColor: colors.border }, pressed && styles.pressed]}>
        <Ionicons name="remove" size={big ? 28 : 22} color={colors.text} />
      </Pressable>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={text => onChange(text.replace(decimals ? /[^0-9.,]/g : /[^0-9]/g, ''))}
        keyboardType={decimals ? 'decimal-pad' : 'number-pad'}
        selectTextOnFocus
        style={[styles.value, big ? styles.valueBig : styles.valueSmall, { color: colors.text, backgroundColor: colors.surface, borderColor: big ? colors.primary : colors.border }]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.more', { label })}
        onPress={() => bump(step)}
        style={({ pressed }) => [box, styles.button, big ? { backgroundColor: colors.primary, borderColor: colors.primary } : { backgroundColor: colors.surface, borderColor: colors.border }, pressed && styles.pressed]}>
        <Ionicons name="add" size={big ? 28 : 22} color={big ? colors.onPrimary : colors.text} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  button: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  big: { width: 64, height: 64, borderRadius: 18 },
  small: { width: 52, height: 52, borderRadius: 15 },
  value: { flex: 1, textAlign: 'center', fontWeight: '800', fontVariant: ['tabular-nums'], borderRadius: Radius.lg, paddingVertical: 0 },
  valueBig: { height: 64, fontSize: 30, borderWidth: 2, borderRadius: 18 },
  valueSmall: { height: 52, fontSize: 22, borderWidth: 1, borderRadius: 15 },
  pressed: { opacity: 0.75 },
});
