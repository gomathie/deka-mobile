import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Header } from '@/components/header';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';

/**
 * After a gate write: sent, or kept on the phone to send by itself, and the
 * server's warnings in its own words (e.g. stock went below zero, D-GF-14).
 */
export function GateSaved({ title, queued, warnings, again }: { title: string; queued: boolean; warnings: string[]; again?: () => void }) {
  const { t } = useTranslation();
  return (
    <Screen
      gap={12}
      header={<Header title={title} />}
      footer={
        <>
          <Button label={t('gate.done')} onPress={() => router.back()} />
          {again ? <Button label={t('gate.again')} variant="plain" onPress={again} /> : null}
        </>
      }>
      <Notice tone={queued ? 'waiting' : 'good'} message={queued ? t('gate.savedOffline') : t('gate.saved')} />
      {warnings.map(warning => <Notice key={warning} tone="sand" message={warning} />)}
    </Screen>
  );
}
