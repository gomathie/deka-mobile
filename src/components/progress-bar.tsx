import { StyleSheet, View } from 'react-native';

import type { ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** How far along something is, 0 to 100. The figures beside it say the same in numbers. */
export function ProgressBar({ progress, track = 'background', height = 12 }: { progress: number; track?: ThemeColor; height?: number }) {
  const { colors } = useTheme();
  const width = Math.max(0, Math.min(100, Number.isFinite(progress) ? progress : 0));
  return (
    <View style={[styles.track, { height, borderRadius: height / 2, backgroundColor: colors[track] }]}>
      <View style={{ width: `${width}%`, height, borderRadius: height / 2, backgroundColor: colors.accent }} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { width: '100%', overflow: 'hidden' },
});
