import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Badge, type Tone } from '@/components/badge';
import { Button, ButtonPair } from '@/components/button';
import { Heading } from '@/components/card';
import { Header } from '@/components/header';
import { List } from '@/components/list';
import { Notice } from '@/components/notice';
import { ProgressBar } from '@/components/progress-bar';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { ConfirmSheet } from '@/components/sheet';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { batchReason, checklist, type Answers } from '@/lib/batch';
import { errorText, fieldError } from '@/lib/errors';
import { RequestError } from '@/lib/session';
import { nextKey } from '@/lib/write-key';
import { useApp, useServerQuery } from '@/state/app';

const STATE_TONE: Record<string, Tone> = { held: 'sand', pending: 'sand', released: 'good', rejected: 'problem' };

// Release and hold are online only (protected decision "Offline writes"),
// and only a quality approver may do them: the server refuses others (403).
export default function BatchCheck() {
  const { t } = useTranslation();
  const { api, access, online, newKey } = useApp();
  const queryClient = useQueryClient();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const query = useServerQuery(['batch', id], () => api.batch(id), { enabled: id > 0 });
  const batch = query.data?.data.data;
  const [answers, setAnswers] = useState<Answers>({});
  const [holding, setHolding] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonMissing, setReasonMissing] = useState(false);
  const [busy, setBusy] = useState<'release' | 'hold'>();
  const [error, setError] = useState<unknown>();
  const releaseKey = useRef(newKey());
  const holdKey = useRef(newKey());

  const back = t('batches.title');
  if (query.isPending) return <Screen header={<Header back={back} />}><LoadingView /></Screen>;
  if (query.error || !batch) {
    return (
      <Screen header={<Header back={back} />}>
        {query.error && !(query.error instanceof RequestError && query.error.status === 404)
          ? <ErrorView error={query.error} onRetry={() => query.refetch()} />
          : <EmptyState icon="flask-outline" title={t('common.notFound')} />}
      </Screen>
    );
  }

  // "held" is waiting: every batch is held until someone releases it.
  const waiting = batch.quality_state === 'held' || batch.quality_state === 'pending';
  const list = checklist(batch.checks, answers);
  const why = batchReason(batch);

  async function decide(action: 'release' | 'hold') {
    if (action === 'hold' && !reason.trim()) {
      setReasonMissing(true);
      return;
    }
    setBusy(action);
    setError(undefined);
    try {
      if (action === 'release') await api.release(id, list.results, releaseKey.current);
      else await api.hold(id, reason.trim(), holdKey.current);
      setHolding(false);
      await queryClient.invalidateQueries({ predicate: q => q.queryKey.some(part => ['batches', 'batch', 'attention'].includes(String(part))) });
      router.back();
    } catch (failure) {
      const used = action === 'release' ? releaseKey : holdKey;
      used.current = nextKey(failure, used.current, newKey);
      setError(failure);
    } finally {
      setBusy(undefined);
    }
  }

  const off = !online || Boolean(busy);
  const hold = <Button key="hold" label={t('batches.hold')} variant="danger" onPress={() => { setError(undefined); setHolding(true); }} disabled={off} />;
  const release = <Button key="release" label={t('batches.release')} icon="checkmark" onPress={() => decide('release')} loading={busy === 'release'} disabled={off || !list.canRelease} />;

  return (
    <Screen
      header={
        <Header
          back={back}
          eyebrow={t('batches.lot')}
          title={batch.lot.name}
          subtitle={batch.lot.product ?? undefined}
          right={<Badge label={t(`batches.states.${waiting ? 'held' : batch.quality_state}`, { defaultValue: batch.quality_state })} tone={STATE_TONE[batch.quality_state] ?? 'sand'} />}>
          {waiting ? <ProgressBar progress={list.total ? (list.done / list.total) * 100 : 0} track="headerControl" /> : null}
        </Header>
      }
      footer={waiting && access.quality_check ? (
        <>
          {!online ? <Notice tone="waiting" message={t('batches.offline')} /> : null}
          {list.failed ? <Notice tone="problem" icon="warning-outline" message={t('batches.failNotice')} /> : null}
          {error && !holding ? <Notice tone="problem" message={errorText(t, error)} /> : null}
          <ButtonPair>{[hold, release]}</ButtonPair>
        </>
      ) : undefined}>
      {why ? <Notice icon="chatbox-ellipses-outline" message={t(why.key, { reason: why.reason })} /> : null}
      {waiting ? (
        <>
          <Heading note={t('batches.progress', { done: list.done, total: list.total })}>{t('batches.checklist')}</Heading>
          <List>
            {batch.checks.map(check => (
              <View key={check.id} style={styles.check}>
                <Text weight={500} style={styles.flex}>{check.label}</Text>
                <Segmented
                  label={check.label}
                  value={answers[check.id] === undefined ? undefined : answers[check.id] ? 'pass' : 'fail'}
                  onChange={value => setAnswers(a => ({ ...a, [check.id]: value === 'pass' }))}
                  options={[{ value: 'pass', label: t('batches.pass'), tone: 'good' }, { value: 'fail', label: t('batches.fail'), tone: 'problem' }]}
                />
              </View>
            ))}
          </List>
        </>
      ) : <Notice message={t('batches.decided')} />}

      <ConfirmSheet
        visible={holding}
        onClose={() => setHolding(false)}
        title={t('batches.holdTitle', { lot: batch.lot.name })}
        subtitle={t('batches.holdBody')}
        label={t('batches.hold')}
        danger
        onConfirm={() => decide('hold')}
        busy={busy === 'hold'}
        disabled={!online}
        problem={error && !fieldError(error, 'reason') ? errorText(t, error) : undefined}>
        <TextField
          label={t('batches.reason')}
          placeholder={t('batches.reasonPlaceholder')}
          value={reason}
          onChangeText={text => { setReason(text); setReasonMissing(false); }}
          multiline
          maxLength={255}
          error={reasonMissing ? t('batches.reasonNeeded') : fieldError(error, 'reason')}
        />
      </ConfirmSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  check: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 70, paddingVertical: 8 },
  flex: { flex: 1 },
});
