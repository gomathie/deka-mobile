import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Badge } from '@/components/badge';
import { Button, ButtonPair } from '@/components/button';
import { Card } from '@/components/card';
import { Header } from '@/components/header';
import { Screen } from '@/components/screen';
import { EmptyState } from '@/components/state-views';
import { Text } from '@/components/text';
import { formatDay, formatTime } from '@/lib/format';
import type { QueueItem } from '@/lib/queue';
import { useApp } from '@/state/app';

// Brief: "A refused write is kept and shown to the person, never retried
// forever, never forced." The person decides: send again, or remove.
export default function Outbox() {
  const { t } = useTranslation();
  const { outbox, queue, online, company } = useApp();
  const [sending, setSending] = useState(false);
  const mine = outbox.filter(item => item.company === company?.id);
  const waiting = mine.some(item => item.state === 'waiting');

  async function sendNow() {
    setSending(true);
    await queue.flush().catch(() => {});
    setSending(false);
  }

  return (
    <Screen
      gap={10}
      header={<Header back={t('more.title')} title={t('outbox.title')} subtitle={t('outbox.subtitle')} />}
      footer={waiting && online ? <Button label={t('outbox.sendNow')} icon="cloud-upload-outline" onPress={sendNow} loading={sending} /> : undefined}>
      {mine.length === 0 ? <EmptyState icon="checkmark" tone="good" title={t('outbox.empty')} /> : mine.map(item => <OutboxRow key={item.key} item={item} />)}
    </Screen>
  );
}

function OutboxRow({ item }: { item: QueueItem }) {
  const { t, i18n } = useTranslation();
  const { queue, online } = useApp();
  const refused = item.state === 'refused';
  // 409: DEKA already made a record from this key with other details; sending
  // again cannot help, so only Remove is offered (lead, 16:20).
  const alreadySent = item.status === 409;
  const reason = alreadySent ? t('common.alreadySent') : item.error === 'server' ? t('outbox.serverGaveUp') : item.error;
  const remove = <Button label={t('outbox.remove')} variant="danger" small onPress={() => queue.discard(item.key)} />;
  return (
    <Card style={styles.card}>
      <View style={styles.top}>
        <Text size={14} color="textSecondary" style={styles.flex}>{t(`outbox.kinds.${item.kind}`)}</Text>
        <Badge label={refused ? t('outbox.refused') : t('outbox.waiting')} tone={refused ? 'problem' : 'sand'} />
      </View>
      <Text size={17} weight={600}>{item.label}</Text>
      <Text size={13} color="textSecondary">{formatDay(item.created_at, i18n.language)}, {formatTime(item.created_at, i18n.language)}</Text>
      {refused ? (
        <>
          {reason ? <Text weight={500} color="danger" style={styles.reason}>{reason}</Text> : null}
          <Text size={14} color="textSecondary" style={styles.help}>{t(alreadySent ? 'outbox.alreadySentHelp' : 'outbox.refusedHelp')}</Text>
          {alreadySent ? remove : (
            <ButtonPair>
              {[
                <Button key="again" label={t('outbox.sendAgain')} variant="quiet" small onPress={async () => { await queue.retry(item.key); if (online) await queue.flush().catch(() => {}); }} />,
                remove,
              ]}
            </ButtonPair>
          )}
        </>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 3 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  flex: { flex: 1 },
  reason: { marginTop: 8 },
  help: { marginTop: 2, marginBottom: 12 },
});
