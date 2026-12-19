import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Radius, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Ionicons, type IconName } from './icon';
import { Text } from './text';

// primary: the one main action of a screen. plain: white, beside it.
// danger: refuse, hold, remove, sign out. quiet: a button inside a white card.
type Variant = 'primary' | 'plain' | 'danger' | 'quiet';

const LOOK: Record<Variant, { bg: ThemeColor; fg: ThemeColor }> = {
  primary: { bg: 'accent', fg: 'onAccent' },
  plain: { bg: 'surface', fg: 'text' },
  danger: { bg: 'problem', fg: 'onProblem' },
  quiet: { bg: 'background', fg: 'text' },
};

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: IconName;
  /** Being sent: the button is off and says so, so a double tap cannot send twice. */
  loading?: boolean;
  disabled?: boolean;
  /** 50 high, for a pair of buttons inside a card. */
  small?: boolean;
}

export function Button({ label, onPress, variant = 'primary', icon, loading, disabled, small }: ButtonProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const off = Boolean(disabled || loading);
  const fg: ThemeColor = off ? 'textSecondary' : LOOK[variant].fg;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off, busy: Boolean(loading) }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        small ? styles.small : variant === 'plain' && styles.plain,
        { backgroundColor: colors[off ? 'border' : LOOK[variant].bg] },
        pressed && styles.pressed,
      ]}>
      <View style={styles.row}>
        {icon && !loading ? <Ionicons name={icon} size={21} color={colors[fg]} /> : null}
        <Text size={small ? 15 : variant === 'primary' ? 17 : 16} weight={600} color={fg} style={styles.label}>
          {loading ? t('common.sending') : label}
        </Text>
      </View>
    </Pressable>
  );
}

/** Two buttons side by side, each half the width. */
export function ButtonPair({ children }: { children: [ReactNode, ReactNode] }) {
  return (
    <View style={styles.pair}>
      <View style={styles.half}>{children[0]}</View>
      <View style={styles.half}>{children[1]}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 58, borderRadius: Radius.button, paddingHorizontal: 16, paddingVertical: 8, alignItems: 'center', justifyContent: 'center' },
  plain: { minHeight: 54, borderRadius: Radius.field },
  small: { minHeight: 50, borderRadius: 18 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  label: { flexShrink: 1, textAlign: 'center' },
  pressed: { opacity: 0.85 },
  pair: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
});
