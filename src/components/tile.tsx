import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

import type { Tone } from './badge';
import { Ionicons, type IconName } from './icon';
import { Text } from './text';

/**
 * The rounded square at the start of a row: an icon, or a customer's
 * initials. Sand unless the colour says something about the record.
 */
export function Tile({ icon, initials, tone = 'sand', size = 44 }: { icon?: IconName; initials?: string; tone?: Tone; size?: number }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.tile, { width: size, height: size, backgroundColor: colors[tone] }]}>
      {icon ? <Ionicons name={icon} size={22} color={colors.onTint} /> : <Text weight={600} color="onTint" maxFontSizeMultiplier={1.2}>{initials}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
