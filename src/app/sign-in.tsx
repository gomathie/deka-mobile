import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View, type TextInputInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Brand } from '@/components/brand';
import { Button } from '@/components/button';
import { Eyebrow } from '@/components/eyebrow';
import { Ionicons } from '@/components/icon';
import { Notice } from '@/components/notice';
import { TextField } from '@/components/text-field';
import { HeroGradient, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { LANGUAGES } from '@/i18n';
import { errorText } from '@/lib/errors';
import { RequestError } from '@/lib/session';
import { useApp } from '@/state/app';

export default function SignIn() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { signIn, hasServer, language, setLanguage } = useApp();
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
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Brand />
          <View style={[styles.hero, { backgroundImage: HeroGradient }]}>
            <Eyebrow color="#B7D8CD">{t('signIn.eyebrow')}</Eyebrow>
            <Text style={styles.heroTitle}>{t('signIn.heroTitle')}</Text>
            <Text style={styles.heroBody}>{t('signIn.heroBody')}</Text>
          </View>

          <View style={styles.heading}>
            <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">{t('signIn.title')}</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{t('signIn.subtitle')}</Text>
          </View>

          <View style={styles.form}>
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
                  hitSlop={12}
                  onPress={() => setHidden(value => !value)}>
                  <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={colors.textMuted} />
                </Pressable>
              }
            />
            {!hasServer ? <Notice tone="warning" message={t('signIn.noServer')} /> : null}
            {error ? <Notice tone="danger" message={error} /> : null}
            <Button label={t('signIn.submit')} icon="arrow-forward" onPress={submit} loading={busy} disabled={!hasServer} />
          </View>

          <View style={styles.languages} accessibilityRole="radiogroup">
            {LANGUAGES.map((code, i) => (
              <View key={code} style={styles.languageRow}>
                {i > 0 ? <Text style={{ color: colors.textMuted }}>·</Text> : null}
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ selected: language === code }}
                  hitSlop={10}
                  onPress={() => setLanguage(code)}>
                  <Text style={[styles.language, { color: language === code ? colors.primary : colors.textSecondary }]}>
                    {t(`languages.${code}`)}
                  </Text>
                </Pressable>
              </View>
            ))}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.xl,
    paddingTop: Spacing.lg,
    gap: Spacing.lg,
  },
  hero: { borderRadius: Radius.lg + 4, padding: Spacing.xl, gap: Spacing.sm, backgroundColor: '#197A69' },
  heroTitle: { color: '#FFFFFF', fontSize: 28, lineHeight: 32, fontWeight: '800', letterSpacing: -1 },
  heroBody: { color: '#B7D8CD', fontSize: 14, lineHeight: 20 },
  heading: { gap: 4, marginTop: Spacing.sm },
  title: { fontSize: 26, fontWeight: '800', letterSpacing: -0.8 },
  subtitle: { fontSize: 14 },
  form: { gap: Spacing.lg },
  languages: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.sm, marginTop: Spacing.sm },
  languageRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  language: { fontSize: 14, fontWeight: '700' },
});
