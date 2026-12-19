import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Radius } from '@/constants/theme';
import { useCounts } from '@/hooks/use-counts';
import { useTheme } from '@/hooks/use-theme';
import { areaHref, type AnyArea } from '@/lib/areas';
import { placeTiles, type Placed } from '@/lib/work-tiles';

import { Ionicons } from './icon';
import { Text } from './text';

/** The areas as tiles, on Work and on a worker's Home. A count shows what waits there. */
export function WorkGrid({ areas }: { areas: AnyArea[] }) {
  const { left, right, wide } = placeTiles(areas);
  return (
    <View style={styles.grid}>
      <View style={styles.columns}>
        <View style={styles.column}>{left.map(tile => <WorkTile key={tile.item.key} {...tile} />)}</View>
        {right.length ? <View style={styles.column}>{right.map(tile => <WorkTile key={tile.item.key} {...tile} />)}</View> : null}
      </View>
      {wide ? <WorkTile {...wide} /> : null}
    </View>
  );
}

function WorkTile({ item, tall, look }: Placed<AnyArea>) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const count = useCounts()[item.key as 'approvals' | 'transfers' | 'batches'];
  const label = t(`work.areas.${item.key}`);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count ? `${label}, ${count}` : label}
      onPress={() => router.push(areaHref(item))}
      style={({ pressed }) => [styles.tile, tall && styles.tall, { backgroundColor: colors[look.bg] }, pressed && styles.pressed]}>
      <View style={styles.top}>
        <Ionicons name={item.icon} size={26} color={colors[look.icon]} />
        {count ? (
          <View style={[styles.count, { backgroundColor: look.bg === 'header' ? colors.headerControl : colors.countBadge }]}>
            <Text size={13} weight={600} color="accent" maxFontSizeMultiplier={1.2}>{count}</Text>
          </View>
        ) : null}
      </View>
      <Text size={15.5} weight={600} color={look.fg}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: { gap: 10 },
  columns: { flexDirection: 'row', gap: 10 },
  column: { flex: 1, gap: 10 },
  // flexGrow closes the small gap when a long word makes one tile taller than its neighbour.
  tile: { minHeight: 92, flexGrow: 1, borderRadius: Radius.card, paddingHorizontal: 16, paddingVertical: 13, justifyContent: 'space-between', gap: 10 },
  tall: { minHeight: 194, flexGrow: 2 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  count: { minWidth: 28, borderRadius: 11, paddingHorizontal: 10, paddingVertical: 3, alignItems: 'center' },
  pressed: { opacity: 0.8 },
});
