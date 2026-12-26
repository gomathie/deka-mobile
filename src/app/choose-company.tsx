import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Brand } from '@/components/brand';
import { Button } from '@/components/button';
import { DirectionIcon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import type { ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useApp } from '@/state/app';

// Plan MA-D3: a person with one company never sees this screen; the session
// opens that company by itself. The list is exactly what the server allowed.
export default function ChooseCompany() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { profile, company, chooseCompany, status, signOut } = useApp();
  const companies = profile?.companies ?? [];
  const picked = useRef(false);

  // Move on once the session has the company (owner's phone, 2026-12-26: a
  // person with two companies stayed on this screen after signing in). The
  // status read at the tap is still 'choose-company', so the screen waits for
  // 'ready': back to where they came from, or home after signing in.
  useEffect(() => {
    if (!picked.current || status !== 'ready') return;
    picked.current = false;
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [status, company?.id]);

  function open(id: number) {
    // The company already open changes nothing, so nothing would move on.
    if (status === 'ready' && company?.id === id) {
      if (router.canGoBack()) router.back();
      else router.replace('/');
      return;
    }
    chooseCompany(id);
    picked.current = true;
  }

  return (
    <Screen
      gap={10}
      header={
        <>
          <Brand />
          <View style={styles.heading}>
            <Text size={34} weight={600} face="title" color="onHeader" accessibilityRole="header">{t('company.title')}</Text>
            <Text color="onHeaderSoft">{t('company.subtitle')}</Text>
          </View>
        </>
      }>
      {companies.map((item, i) => {
        // The company open now, or the first one right after signing in.
        const featured = company ? item.id === company.id : i === 0;
        const fg: ThemeColor = featured ? 'onAccent' : 'text';
        return (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={`${t('company.open')} ${item.name}`}
            onPress={() => open(item.id)}
            style={({ pressed }) => [styles.card, { backgroundColor: featured ? colors.accent : colors.surface }, pressed && styles.pressed]}>
            <View style={[styles.initial, { backgroundColor: featured ? colors.onAccent : colors.sand }]}>
              <Text size={20} weight={600} color={featured ? 'accent' : 'onTint'} maxFontSizeMultiplier={1.2}>{item.name.slice(0, 1)}</Text>
            </View>
            <View style={styles.flex}>
              <Text size={17} weight={600} color={fg}>{item.name}</Text>
              <Text size={13} color={featured ? 'onAccent' : 'textSecondary'}>{item.currency}</Text>
            </View>
            <DirectionIcon name="arrow-forward" size={22} color={colors[fg]} />
          </Pressable>
        );
      })}
      <Text size={14} color="textSecondary" style={styles.foot}>{t('company.oneCompany')}</Text>
      {/* A way out from here too: someone who signed in with the wrong account
          must not be stuck before any company opens (owner, 2026-12-26). */}
      <Button label={t('more.signOut')} icon="log-out-outline" variant="quiet" onPress={() => { void signOut(); }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 8, marginTop: 18, marginBottom: 4 },
  card: { borderRadius: 26, paddingHorizontal: 16, paddingVertical: 18, flexDirection: 'row', alignItems: 'center', gap: 14 },
  initial: { width: 52, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
  foot: { textAlign: 'center', marginHorizontal: 12, marginTop: 8 },
  pressed: { opacity: 0.85 },
});
