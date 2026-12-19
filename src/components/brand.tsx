import { Image, StyleSheet, View } from 'react-native';

/**
 * The DEKA logo for charcoal: the mark on a white tile, because a third of
 * the mark is charcoal itself and would disappear, and white letters. The
 * letters are a picture of the brand's own drawing, never typed in a font
 * (docs/brand/, lead 2026-12-19).
 */
export function Brand({ size = 44 }: { size?: number }) {
  const height = Math.round(size * 0.42);
  return (
    <View style={[styles.row, { gap: Math.round(size * 0.3) }]} accessible accessibilityRole="image" accessibilityLabel="DEKA">
      <View style={[styles.tile, { width: size, height: size, borderRadius: Math.round(size * 0.28) }]}>
        <Image source={require('../../assets/images/logo-mark.png')} style={{ width: size * 0.74, height: size * 0.74 }} />
      </View>
      <Image source={require('../../assets/images/logo-word.png')} style={{ width: Math.round((height * 389) / 70), height }} resizeMode="contain" />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  tile: { backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
});
