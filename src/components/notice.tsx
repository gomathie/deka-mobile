import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

import type { Tone } from './badge';
import { Ionicons, type IconName } from './icon';
import { Text } from './text';

const ICONS: Record<Tone, IconName> = {
  neutral: 'information-circle-outline',
  sand: 'information-circle-outline',
  waiting: 'cloud-offline-outline',
  problem: 'alert-circle-outline',
  good: 'checkmark-circle-outline',
};

/** A short message above a form's button, such as why it is off. */
export function Notice({ tone = 'neutral', message, icon }: { tone?: Tone; message: string; icon?: IconName }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.box, { backgroundColor: colors[tone] }]} accessibilityRole="alert">
      <Ionicons name={icon ?? ICONS[tone]} size={20} color={colors.onTint} />
      <Text size={14} color="onTint" style={styles.text}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', gap: 10, alignItems: 'center', paddingHorizontal: 14, paddingVertical: 11, borderRadius: 18 },
  text: { flex: 1 },
});
