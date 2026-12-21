import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

import { Text } from './text';

/** "Ama Owusu" gives "AO". */
export function initials(name: string | null | undefined) {
  return (name ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map(part => [...part][0]?.toUpperCase()).join('');
}

/** The signed-in person: amber, with charcoal letters. */
export function Avatar({ name, size = 48 }: { name: string; size?: number }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.accent }]}>
      <Text size={size > 50 ? 18 : 14} weight={600} color="onAccent" maxFontSizeMultiplier={1.2}>{initials(name)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center' },
});
