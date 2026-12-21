import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet } from 'react-native';

import { TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { i18n, LANGUAGE_NAMES, LANGUAGES, type Language } from '@/i18n';
import { useApp } from '@/state/app';

import { Ionicons } from './icon';
import { ListRow } from './list';
import { Sheet, SheetOptions } from './sheet';
import { Text } from './text';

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

function LanguageSheet({ open, setOpen }: { open: boolean; setOpen: (open: boolean) => void }) {
  const { t } = useTranslation();
  const { language } = useApp();
  const choose = useChooseLanguage();
  return (
    <Sheet visible={open} onClose={() => setOpen(false)} title={t('more.language')}>
      <SheetOptions options={OPTIONS} value={language} onChoose={value => { setOpen(false); void choose(value); }} />
    </Sheet>
  );
}

/** The language row on More. */
export function LanguageRow() {
  const { t } = useTranslation();
  const { language } = useApp();
  const [open, setOpen] = useState(false);
  return (
    <>
      <ListRow
        icon="globe-outline"
        title={t('more.language')}
        subtitle={LANGUAGE_NAMES[language]}
        accessibilityLabel={`${t('more.language')}: ${LANGUAGE_NAMES[language]}`}
        onPress={() => setOpen(true)}
      />
      <LanguageSheet open={open} setOpen={setOpen} />
    </>
  );
}

/** The small language switch under the sign-in form. */
export function LanguageLink() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { language } = useApp();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('more.language')}: ${LANGUAGE_NAMES[language]}`}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
        <Ionicons name="globe-outline" size={20} color={colors.textSecondary} />
        <Text weight={500} color="textSecondary">{LANGUAGE_NAMES[language]}</Text>
      </Pressable>
      <LanguageSheet open={open} setOpen={setOpen} />
    </>
  );
}

const styles = StyleSheet.create({
  link: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, alignSelf: 'center', minHeight: TouchTarget, paddingHorizontal: 16 },
  pressed: { opacity: 0.6 },
});
