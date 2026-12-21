import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View, type TextInputInstance } from 'react-native';

import { Brand } from '@/components/brand';
import { Button } from '@/components/button';
import { Ionicons } from '@/components/icon';
import { LanguageLink } from '@/components/language-picker';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { useTheme } from '@/hooks/use-theme';
import { errorText } from '@/lib/errors';
import { RequestError } from '@/lib/session';
import { useApp } from '@/state/app';

export default function SignIn() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { signIn, hasServer } = useApp();
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [hidden, setHidden] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const passwordRef = useRef<TextInputInstance>(null);

  async function submit() {
    if (!login.trim() || !password) {
      setError(t('signIn.missing'));
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      // The password lives only in this screen's state; it is never stored or logged.
      await signIn(login, password);
    } catch (failure) {
      // A refused sign-in is a 422 with the server's words, or a 429 (brief).
      setError(failure instanceof RequestError && failure.status === 422 ? failure.message : errorText(t, failure));
      setPassword('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      gap={14}
      header={
        <>
          <Brand />
          <View style={styles.hero}>
            <Text size={42} weight={600} face="title" color="onHeader" style={styles.heroTitle}>{t('signIn.heroTitle')}</Text>
            <Text size={16} color="onHeaderSoft">{t('signIn.heroBody')}</Text>
          </View>
        </>
      }>
      <View style={styles.heading}>
        <Text size={24} weight={600} face="title" accessibilityRole="header">{t('signIn.title')}</Text>
        <Text color="textSecondary">{t('signIn.subtitle')}</Text>
      </View>
      <TextField
        label={t('signIn.login')}
        placeholder={t('signIn.loginPlaceholder')}
        value={login}
        onChangeText={setLogin}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        textContentType="username"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        editable={!busy}
      />
      <TextField
        ref={passwordRef}
        label={t('signIn.password')}
        placeholder={t('signIn.passwordPlaceholder')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry={hidden}
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
        editable={!busy}
        trailing={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? t('signIn.showPassword') : t('signIn.hidePassword')}
            onPress={() => setHidden(value => !value)}
            style={styles.eye}>
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={22} color={colors.textSecondary} />
          </Pressable>
        }
      />
      {!hasServer ? <Notice tone="waiting" message={t('signIn.noServer')} /> : null}
      {error ? <Notice tone="problem" message={error} /> : null}
      <Button label={t('signIn.submit')} onPress={submit} loading={busy} disabled={!hasServer} />
      <LanguageLink />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: 12, marginTop: 24, marginBottom: 8 },
  heroTitle: { lineHeight: 46 },
  heading: { marginHorizontal: 6, marginTop: 8, gap: 2 },
  eye: { width: 44, height: 44, marginRight: -10, alignItems: 'center', justifyContent: 'center' },
});
