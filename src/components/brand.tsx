import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

/** The DEKA mark from the approved mockup: a green square with a "d". */
export function Brand() {
  const { colors } = useTheme();
  return (
    <View style={styles.row} accessibilityRole="header" accessibilityLabel="DEKA">
      <View style={[styles.mark, { backgroundColor: colors.primary }]}>
        <Text style={styles.markText}>d</Text>
      </View>
      <Text style={[styles.word, { color: colors.text }]}>deka</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  mark: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  markText: { color: '#FFFFFF', fontSize: 17, fontWeight: '900', marginTop: -2 },
  word: { fontSize: 24, fontWeight: '900', letterSpacing: -1.5 },
});
