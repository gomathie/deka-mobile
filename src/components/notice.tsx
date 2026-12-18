import { StyleSheet, Text, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Ionicons, type IconName } from './icon';

type Tone = 'info' | 'warning' | 'danger' | 'success';

const ICONS: Record<Tone, IconName> = {
  info: 'information-circle-outline',
  warning: 'cloud-offline-outline',
  danger: 'alert-circle-outline',
  success: 'checkmark-circle-outline',
};

/** An inline message, e.g. the offline refusal above a form's button. */
export function Notice({ tone = 'info', message, icon }: { tone?: Tone; message: string; icon?: IconName }) {
  const { colors } = useTheme();
  const bg = { info: colors.infoSoft, warning: colors.warningSoft, danger: colors.dangerSoft, success: colors.successSoft }[tone];
  const fg = { info: colors.info, warning: colors.warning, danger: colors.danger, success: colors.success }[tone];
  return (
    <View style={[styles.box, { backgroundColor: bg }]} accessibilityRole="alert">
      <Ionicons name={icon ?? ICONS[tone]} size={18} color={fg} />
      <Text style={[styles.text, { color: fg }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start', padding: Spacing.md, borderRadius: Radius.md },
  text: { flex: 1, fontSize: 13, lineHeight: 19, fontWeight: '700' },
});
