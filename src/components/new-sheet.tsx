import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { I18nManager, Pressable, StyleSheet, Text, View } from 'react-native';

import { Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { NewAction } from '@/lib/areas';

import { Ionicons } from './icon';
import { Sheet } from './sheet';

/** What the "New" button opens: the things this person can record from the phone. */
export function NewSheet({ visible, onClose, actions }: { visible: boolean; onClose: () => void; actions: NewAction[] }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title={t('new.title')}>
      {actions.map(action => (
        <Pressable
          key={action.key}
          accessibilityRole="button"
          onPress={() => { onClose(); router.push(action.href); }}
          style={({ pressed }) => [styles.row, { borderTopColor: colors.border }, pressed && styles.pressed]}>
          <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name={action.icon} size={22} color={colors.primary} />
          </View>
          <View style={styles.text}>
            <Text style={[styles.label, { color: colors.text }]}>{t(`new.${action.key}`)}</Text>
            <Text style={[styles.note, { color: colors.textSecondary }]}>{t(`new.${action.key}Note`)}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} style={I18nManager.isRTL ? styles.flip : undefined} />
        </Pressable>
      ))}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: TouchTarget + 16, paddingVertical: Spacing.sm, borderTopWidth: StyleSheet.hairlineWidth },
  icon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
  label: { fontSize: 15, fontWeight: '700' },
  note: { fontSize: 12.5 },
  pressed: { opacity: 0.8 },
  flip: { transform: [{ scaleX: -1 }] },
});
