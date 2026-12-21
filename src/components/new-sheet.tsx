import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Radius, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { NewAction } from '@/lib/areas';

import { Ionicons } from './icon';
import { Sheet } from './sheet';
import { Text } from './text';

// The first action is the one this person records most, so it is the amber one.
const LOOK: { bg: ThemeColor; fg: ThemeColor }[] = [
  { bg: 'accent', fg: 'onAccent' },
  { bg: 'sand', fg: 'onTint' },
  { bg: 'neutral', fg: 'onTint' },
  { bg: 'surface', fg: 'text' },
];

/** What the New button opens: the things this person can record from the phone. */
export function NewSheet({ visible, onClose, actions }: { visible: boolean; onClose: () => void; actions: NewAction[] }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title={t('new.title')}>
      <View style={styles.grid}>
        {actions.map((action, i) => {
          const { bg, fg } = LOOK[i % LOOK.length];
          return (
            <Pressable
              key={action.key}
              accessibilityRole="button"
              onPress={() => { onClose(); router.push(action.href); }}
              style={({ pressed }) => [styles.tile, { backgroundColor: colors[bg] }, pressed && styles.pressed]}>
              <Ionicons name={action.icon} size={30} color={colors[fg]} />
              <View style={styles.words}>
                <Text size={16} weight={600} color={fg}>{t(`new.${action.key}`)}</Text>
                <Text size={13} color={fg}>{t(`new.${action.key}Note`)}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexBasis: '46%', flexGrow: 1, minHeight: 126, borderRadius: Radius.card, paddingHorizontal: 16, paddingVertical: 14, justifyContent: 'space-between', gap: 12 },
  words: { gap: 3 },
  pressed: { opacity: 0.8 },
});
