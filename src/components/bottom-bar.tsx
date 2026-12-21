import { useSyncExternalStore } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';

import { MaxContentWidth } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Ionicons, type IconName } from './icon';
import { Text } from './text';

export type BarItem = { key: string; label: string; icon: IconName; active: IconName; on: boolean; onPress: () => void; badge?: number; badgeLabel?: string };

/** Height of the bar, and the space above it before the last row of a page. */
export const BAR_HEIGHT = 70;
export const barBottom = (inset: number) => Math.max(20, inset + 6);

function subscribe(changed: () => void) {
  const shown = Keyboard.addListener('keyboardDidShow', changed);
  const hidden = Keyboard.addListener('keyboardDidHide', changed);
  return () => { shown.remove(); hidden.remove(); };
}
const keyboardOpen = () => Keyboard.isVisible();

/**
 * The five menus on a floating charcoal bar, with New in amber in the middle
 * (owner, 2026-12-19). It steps aside while the keyboard is open, or it would
 * sit on top of the search results.
 */
export function BottomBar({ items, add, bottom }: { items: BarItem[]; add?: { label: string; onPress: () => void }; bottom: number }) {
  const { colors } = useTheme();
  const typing = useSyncExternalStore(subscribe, keyboardOpen);
  if (typing) return null;
  const middle = items.length - 2;
  return (
    <View style={[styles.place, { bottom }]} pointerEvents="box-none">
      <View style={[styles.bar, { backgroundColor: colors.header }]} accessibilityRole="tablist">
        {items.slice(0, middle).map(({ key, ...item }) => <Item key={key} {...item} />)}
        {add ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={add.label}
            onPress={add.onPress}
            style={({ pressed }) => [styles.add, { backgroundColor: colors.accent }, pressed && styles.pressed]}>
            <Ionicons name="add" size={28} color={colors.onAccent} />
            <Text size={12} weight={600} color="onAccent" maxFontSizeMultiplier={1.1} numberOfLines={1}>{add.label}</Text>
          </Pressable>
        ) : null}
        {items.slice(middle).map(({ key, ...item }) => <Item key={key} {...item} />)}
      </View>
    </View>
  );
}

function Item({ label, icon, active, on, onPress, badge, badgeLabel }: Omit<BarItem, 'key'>) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={badge && badgeLabel ? `${label}, ${badgeLabel}` : label}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
      <View>
        <Ionicons name={on ? active : icon} size={24} color={on ? colors.accent : colors.onHeaderSoft} />
        {badge ? (
          <View style={[styles.badge, { backgroundColor: colors.problem }]}>
            <Text size={11} weight={600} color="onProblem" maxFontSizeMultiplier={1}>{badge}</Text>
          </View>
        ) : null}
      </View>
      {/* Long words (Russian, Swahili) shrink a little rather than lose their end. */}
      <Text size={12} weight={500} color={on ? 'accent' : 'onHeaderSoft'} maxFontSizeMultiplier={1.1} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', left: 14, right: 14, alignItems: 'center' },
  bar: { width: '100%', maxWidth: MaxContentWidth - 28, height: BAR_HEIGHT, borderRadius: 26, paddingHorizontal: 6, flexDirection: 'row', alignItems: 'center', elevation: 6, boxShadow: '0 8 20 0 rgba(31, 41, 51, 0.28)' },
  item: { flex: 1, height: 58, alignItems: 'center', justifyContent: 'center', gap: 3 },
  add: { width: 58, height: 58, marginHorizontal: 4, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -5, right: -12, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
});
