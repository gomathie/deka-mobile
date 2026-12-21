import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { Hint } from '@/components/card';
import { Header } from '@/components/header';
import { LanguageRow } from '@/components/language-picker';
import { List, ListRow } from '@/components/list';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { unregisterPush } from '@/lib/push';
import { useApp } from '@/state/app';

export default function More() {
  const { t } = useTranslation();
  const { profile, company, outbox, signOut, api } = useApp();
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
    <Screen
      header={
        <Header title={t('more.title')}>
          <View style={styles.person}>
            <Avatar name={profile?.user.name ?? ''} size={56} />
            <View style={styles.flex}>
              <Text size={18} weight={600} color="onHeader">{profile?.user.name}</Text>
              <Text size={14} color="onHeaderSoft">{profile?.user.email ?? profile?.user.username}</Text>
            </View>
          </View>
        </Header>
      }>
      <List>
        <ListRow icon="business-outline" title={t('more.company')} subtitle={company?.name} onPress={several ? () => router.push('/choose-company') : undefined} />
        <ListRow
          icon="cloud-upload-outline"
          title={t('more.outbox')}
          subtitle={pending ? t('more.outboxCount', { count: pending }) : t('more.outboxNone')}
          onPress={() => router.push('/outbox')}
        />
        <LanguageRow />
      </List>
      <Button label={t('more.signOut')} variant="danger" icon="log-out-outline" onPress={confirmSignOut} disabled={leaving} />
      <Hint>{t('more.version', { version: Constants.expoConfig?.version ?? '' })}</Hint>
    </Screen>
  );
}

const styles = StyleSheet.create({
  person: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  flex: { flex: 1 },
});
