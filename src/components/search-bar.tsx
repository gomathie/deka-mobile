import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

import { Ionicons, type IconName } from './icon';
import { useFont } from './text';

interface SearchBarProps {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  /** The scan button of the stock search. */
  action?: { icon: IconName; label: string; onPress: () => void };
}

/** The search box in a list's charcoal header. */
export function SearchBar({ value, onChangeText, placeholder, action }: SearchBarProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const font = useFont(400);
  return (
    <View style={styles.row}>
      <View style={[styles.box, { backgroundColor: colors.headerControl }]}>
        <Ionicons name="search" size={20} color={colors.onHeaderSoft} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          accessibilityLabel={placeholder}
          placeholderTextColor={colors.onHeaderSoft}
          selectionColor={colors.accent}
          style={[styles.input, font, { color: colors.onHeader }]}
          maxFontSizeMultiplier={1.4}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
        {value.length > 0 ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.clearSearch')} onPress={() => onChangeText('')} hitSlop={14}>
            <Ionicons name="close-circle" size={20} color={colors.onHeaderSoft} />
          </Pressable>
        ) : null}
      </View>
      {action ? (
        <Pressable accessibilityRole="button" accessibilityLabel={action.label} onPress={action.onPress} style={({ pressed }) => [styles.action, { backgroundColor: colors.accent }, pressed && styles.pressed]}>
          <Ionicons name={action.icon} size={26} color={colors.onAccent} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  box: { flex: 1, minWidth: 0, minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, borderRadius: 18 },
  input: { flex: 1, minWidth: 0, fontSize: 15, paddingVertical: 8, paddingHorizontal: 0 },
  action: { width: 52, minHeight: 50, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8 },
});
