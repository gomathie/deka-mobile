import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { EmptyState } from '@/components/state-views';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDate, formatTime } from '@/lib/format';
import type { QueueItem } from '@/lib/queue';
import { useApp } from '@/state/app';

// Brief: "A refused write is kept and shown to the person, never retried
// forever, never forced." The person decides: send again, or remove.
export default function Outbox() {
  const { t } = useTranslation();
  const { colors } = useTheme();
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
    <Screen>
      <ScreenHeader title={t('outbox.title')} onBack={() => router.back()} />
      <Text style={[styles.sub, { color: colors.textSecondary }]}>{t('outbox.subtitle')}</Text>
      {mine.length === 0 ? (
        <EmptyState icon="cloud-done-outline" title={t('outbox.empty')} />
      ) : (
        <>
          {mine.map(item => <OutboxRow key={item.key} item={item} />)}
          {waiting && online ? <Button label={t('outbox.sendNow')} icon="cloud-upload-outline" onPress={sendNow} loading={sending} /> : null}
        </>
      )}
    </Screen>
  );
}

function OutboxRow({ item }: { item: QueueItem }) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { queue, online } = useApp();
  const refused = item.state === 'refused';
  // 409: DEKA already made a record from this key with other details; sending
  // again cannot help, so only Remove is offered (lead, 16:20).
  const alreadySent = item.status === 409;
  const reason = alreadySent ? t('common.alreadySent') : item.error === 'server' ? t('outbox.serverGaveUp') : item.error;
  return (
    <Card style={styles.card}>
      <View style={styles.top}>
        <Text style={[styles.kind, { color: colors.textSecondary }]}>{t(`outbox.kinds.${item.kind}`)}</Text>
        <Badge label={refused ? t('outbox.refused') : t('outbox.waiting')} tone={refused ? 'danger' : 'warning'} />
      </View>
      <Text style={[styles.label, { color: colors.text }]}>{item.label}</Text>
      <Text style={[styles.when, { color: colors.textMuted }]}>
        {formatDate(item.created_at, i18n.language)} · {formatTime(item.created_at, i18n.language)}
      </Text>
      {refused ? (
        <>
          {reason ? <Text style={[styles.reason, { color: colors.danger }]}>{reason}</Text> : null}
          <Text style={[styles.help, { color: colors.textSecondary }]}>{t(alreadySent ? 'outbox.alreadySentHelp' : 'outbox.refusedHelp')}</Text>
          <View style={styles.actions}>
            {alreadySent ? null : (
              <View style={styles.flex}>
                <Button label={t('outbox.sendAgain')} variant="outline" onPress={async () => { await queue.retry(item.key); if (online) await queue.flush().catch(() => {}); }} />
              </View>
            )}
            <View style={styles.flex}>
              <Button label={t('outbox.remove')} variant="danger" onPress={() => queue.discard(item.key)} />
            </View>
          </View>
        </>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  sub: { fontSize: 14 },
  card: { gap: 6 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  kind: { fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 },
  label: { fontSize: 16, fontWeight: '800' },
  when: { fontSize: 12.5 },
  reason: { fontSize: 14, fontWeight: '700', marginTop: Spacing.xs },
  help: { fontSize: 13, lineHeight: 19 },
  actions: { flexDirection: 'row', gap: Spacing.md, marginTop: Spacing.sm },
  flex: { flex: 1 },
});
