import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, I18nManager, Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Ionicons } from '@/components/icon';
import { Screen } from '@/components/screen';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { LANGUAGES } from '@/i18n';
import { unregisterPush } from '@/lib/push';
import { useApp } from '@/state/app';

export default function More() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { profile, company, outbox, language, setLanguage, signOut, api } = useApp();
  const [leaving, setLeaving] = useState(false);
  const several = (profile?.companies.length ?? 0) > 1;
  const pending = outbox.length;

  function confirmSignOut() {
    // Sign-out wipes the outbox too (protected decision "401 wipes everything"
    // applies to sign-out as well), so say so before it happens.
    Alert.alert(t('more.signOut'), t('more.signOutBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('more.signOut'),
        style: 'destructive',
        onPress: async () => {
          setLeaving(true);
          await unregisterPush(api);
          await signOut();
        },
      },
    ]);
  }

  return (
    <Screen>
      <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">{t('more.title')}</Text>

      <Card style={styles.person}>
        <Avatar initials={(profile?.user.name ?? '').split(' ').map(p => p[0]).slice(0, 2).join('')} size={46} />
        <View style={styles.flex}>
          <Text style={[styles.name, { color: colors.text }]}>{profile?.user.name}</Text>
          <Text style={[styles.meta, { color: colors.textSecondary }]}>{profile?.user.email ?? profile?.user.username}</Text>
        </View>
      </Card>

      <View style={styles.group}>
        <Row
          icon="business-outline"
          label={t('more.company')}
          value={company?.name}
          onPress={several ? () => router.push('/choose-company') : undefined}
        />
        <Row
          icon="cloud-upload-outline"
          label={t('more.outbox')}
          value={pending ? t('more.outboxCount', { count: pending }) : t('more.outboxNone')}
          onPress={() => router.push('/outbox')}
        />
      </View>

      <View style={styles.group}>
        <Text style={[styles.groupLabel, { color: colors.textSecondary }]}>{t('more.language')}</Text>
        <View style={[styles.segment, { backgroundColor: colors.surfaceAlt }]} accessibilityRole="radiogroup">
          {LANGUAGES.map(code => {
            const selected = code === language;
            return (
              <Pressable
                key={code}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => setLanguage(code)}
                style={[styles.segmentItem, selected && { backgroundColor: colors.surface }]}>
                <Text style={[styles.segmentText, { color: selected ? colors.primary : colors.textSecondary }]}>{t(`languages.${code}`)}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Button label={t('more.signOut')} variant="danger" icon="log-out-outline" onPress={confirmSignOut} loading={leaving} />
      <Text style={[styles.version, { color: colors.textMuted }]}>{t('more.version', { version: Constants.expoConfig?.version ?? '' })}</Text>
    </Screen>
  );
}

function Row({ icon, label, value, onPress }: { icon: 'business-outline' | 'cloud-upload-outline'; label: string; value?: string; onPress?: () => void }) {
  const { colors } = useTheme();
  return (
    <Card onPress={onPress} style={styles.row}>
      <Ionicons name={icon} size={20} color={colors.primary} />
      <Text style={[styles.rowLabel, { color: colors.text }]}>{label}</Text>
      <Text style={[styles.rowValue, { color: colors.textSecondary }]} numberOfLines={1}>{value}</Text>
      {onPress ? <Ionicons name="chevron-forward" size={18} color={colors.textMuted} style={I18nManager.isRTL ? styles.flip : undefined} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 28, fontWeight: '800', letterSpacing: -1 },
  person: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  flex: { flex: 1 },
  name: { fontSize: 16, fontWeight: '800' },
  meta: { fontSize: 13, marginTop: 2 },
  group: { gap: Spacing.sm },
  groupLabel: { fontSize: 13, fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: TouchTarget + 8, paddingVertical: Spacing.md },
  rowLabel: { fontSize: 15, fontWeight: '700' },
  rowValue: { flex: 1, textAlign: 'right', fontSize: 14 },
  segment: { flexDirection: 'row', borderRadius: Radius.md, padding: 4, gap: 4 },
  segmentItem: { flex: 1, minHeight: TouchTarget - 4, borderRadius: Radius.sm, alignItems: 'center', justifyContent: 'center' },
  segmentText: { fontSize: 14, fontWeight: '800' },
  version: { fontSize: 12, textAlign: 'center' },
  flip: { transform: [{ scaleX: -1 }] },
});
