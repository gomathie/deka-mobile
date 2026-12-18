import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet, Text } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { i18n, LANGUAGE_NAMES, LANGUAGES, type Language } from '@/i18n';
import { useApp } from '@/state/app';

import { Ionicons } from './icon';
import { PickerField, Sheet, SheetOptions } from './sheet';

// Seven languages no longer fit a row of buttons (they did with two), so the
// choice is a sheet, each language written in its own name.
const OPTIONS = LANGUAGES.map(code => ({ value: code, label: LANGUAGE_NAMES[code] }));

/**
 * Changes the language. Arabic reads right to left: React Native applies a
 * new direction only on the next start, so the person is told to reopen DEKA.
 */
export function useChooseLanguage() {
  const { setLanguage } = useApp();
  return useCallback(async (code: string) => {
    const reopen = await setLanguage(code as Language);
    if (reopen) Alert.alert(i18n.t('common.reopenTitle'), i18n.t('common.reopenBody'));
  }, [setLanguage]);
}

/** The language field on More. */
export function LanguageField() {
  const { t } = useTranslation();
  const { language } = useApp();
  const choose = useChooseLanguage();
  const [open, setOpen] = useState(false);
  return (
    <PickerField
      label={t('more.language')}
      icon="language-outline"
      options={OPTIONS}
      value={language}
      placeholder={LANGUAGE_NAMES[language]}
      onChange={value => void choose(value)}
      open={open}
      setOpen={setOpen}
    />
  );
}

/** The small language switch under the sign-in form. */
export function LanguageLink() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { language } = useApp();
  const choose = useChooseLanguage();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('more.language')}: ${LANGUAGE_NAMES[language]}`}
        hitSlop={10}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
        <Ionicons name="language-outline" size={17} color={colors.textSecondary} />
        <Text style={[styles.label, { color: colors.textSecondary }]}>{LANGUAGE_NAMES[language]}</Text>
        <Ionicons name="chevron-down" size={14} color={colors.textMuted} />
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} title={t('more.language')}>
        <SheetOptions options={OPTIONS} value={language} onChoose={value => { setOpen(false); void choose(value); }} />
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  link: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, alignSelf: 'center', marginTop: Spacing.sm, paddingVertical: 6 },
  label: { fontSize: 14, fontWeight: '700' },
  pressed: { opacity: 0.6 },
});
