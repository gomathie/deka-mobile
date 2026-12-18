import { StyleSheet, Text } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export function Eyebrow({ children, color }: { children: string; color?: string }) {
  const { colors } = useTheme();
  return <Text style={[styles.text, { color: color ?? colors.primary }]}>{children.toUpperCase()}</Text>;
}

const styles = StyleSheet.create({
  text: { fontSize: 11, fontWeight: '800', letterSpacing: 1.6 },
});
