import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

interface AvatarProps {
  initials: string;
  size?: number;
  tone?: 'primary' | 'neutral';
}

export function Avatar({ initials, size = 40, tone = 'primary' }: AvatarProps) {
  const { colors } = useTheme();
  const backgroundColor = tone === 'primary' ? colors.primary : colors.surfaceAlt;
  const color = tone === 'primary' ? '#FFFFFF' : colors.text;

  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2, backgroundColor },
      ]}>
      <Text style={[styles.label, { color, fontSize: size * 0.36 }]}>{initials}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
