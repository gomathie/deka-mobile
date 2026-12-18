import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Badge, type BadgeTone } from '@/components/badge';
import { Button } from '@/components/button';
import { FigureCard } from '@/components/figure-card';
import { List } from '@/components/list';
import { Notice } from '@/components/notice';
import { PageTitle } from '@/components/page-title';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { Sheet } from '@/components/sheet';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { TextField } from '@/components/text-field';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { checklist, checkResult, type Answer } from '@/lib/batch';
import { errorText, fieldError } from '@/lib/errors';
import { amountInput, formatQuantity } from '@/lib/format';
import { RequestError } from '@/lib/session';
import { nextKey } from '@/lib/write-key';
import { useApp, useServerQuery } from '@/state/app';

const STATE_TONE: Record<string, BadgeTone> = { pending: 'warning', released: 'success', held: 'danger' };

// Release and hold are online only (protected decision "Offline writes"),
// and only a quality approver may do them: the server refuses others (403).
export default function BatchCheck() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { api, access, online, newKey } = useApp();
  const queryClient = useQueryClient();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const query = useServerQuery(['batch', id], () => api.batch(id), { enabled: id > 0 });
  const batch = query.data?.data.data;
  const [answers, setAnswers] = useState<Record<number, Answer>>({});
  const [holding, setHolding] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonMissing, setReasonMissing] = useState(false);
  const [busy, setBusy] = useState<'release' | 'hold'>();
  const [error, setError] = useState<unknown>();
  const releaseKey = useRef(newKey());
  const holdKey = useRef(newKey());

  if (query.isPending) return <Screen><PageTitle back={t('batches.title')} /><LoadingView /></Screen>;
  if (query.error || !batch) {
    return (
      <Screen>
        <PageTitle back={t('batches.title')} />
        {query.error && !(query.error instanceof RequestError && query.error.status === 404)
          ? <ErrorView message={errorText(t, query.error)} onRetry={() => query.refetch()} />
          : <EmptyState icon="flask-outline" title={t('common.notFound')} />}
      </Screen>
    );
  }

  const pending = batch.quality_state === 'pending';
  const list = checklist(batch.checks, answers);
  const answer = (checkId: number, patch: Answer) => setAnswers(a => ({ ...a, [checkId]: { ...a[checkId], ...patch } }));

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

  return (
    <Screen
      footer={pending && access.quality_check ? (
        <>
          {!online ? <Notice tone="warning" message={t('batches.offline')} /> : null}
          {list.failed ? <Notice tone="danger" message={t('batches.failNotice')} /> : null}
          {error && !holding ? <Notice tone="danger" message={errorText(t, error)} /> : null}
          <View style={styles.buttons}>
            <View style={styles.flex}>
              <Button label={t('batches.release')} icon="checkmark" onPress={() => decide('release')} loading={busy === 'release'} disabled={!online || Boolean(busy) || !list.canRelease} />
            </View>
            <View style={styles.flex}>
              <Button label={t('batches.hold')} variant="danger" onPress={() => { setError(undefined); setHolding(true); }} disabled={!online || Boolean(busy)} />
            </View>
          </View>
        </>
      ) : undefined}>
      <PageTitle back={t('batches.title')} />
      <FigureCard
        eyebrow={t('batches.lot')}
        value={batch.lot.name}
        compact
        sub={batch.lot.product?.name}
        chip={<Badge label={t(`batches.states.${batch.quality_state}`, { defaultValue: batch.quality_state })} tone={STATE_TONE[batch.quality_state] ?? 'neutral'} />}
      />
      {!pending ? <Notice tone="info" message={t('batches.decided')} /> : null}
      {pending ? (
        <View style={styles.section}>
          <View style={styles.headingRow}>
            <Text style={[styles.heading, { color: colors.text }]} accessibilityRole="header">{t('batches.checklist')}</Text>
            <Text style={[styles.progress, { color: colors.textMuted }]}>{t('batches.progress', { done: list.done, total: list.total })}</Text>
          </View>
          <List>
            {batch.checks.map(check => {
              const result = checkResult(check, answers[check.id]);
              return (
                <View key={check.id} style={styles.check}>
                  <View style={styles.flex}>
                    <Text style={[styles.checkLabel, { color: colors.text }]}>{check.label}</Text>
                    {check.kind === 'number' && (check.min != null || check.max != null) ? (
                      <Text style={[styles.range, { color: result && !result.passed ? colors.danger : colors.textSecondary }]}>
                        {t('batches.range', { min: formatQuantity(check.min, i18n.language), max: formatQuantity(check.max, i18n.language) })}
                      </Text>
                    ) : null}
                  </View>
                  {check.kind === 'pass_fail' ? (
                    <Segmented
                      label={check.label}
                      value={answers[check.id]?.passed === undefined ? undefined : answers[check.id]?.passed ? 'pass' : 'fail'}
                      onChange={value => answer(check.id, { passed: value === 'pass' })}
                      options={[{ value: 'pass', label: t('batches.pass') }, { value: 'fail', label: t('batches.fail'), tone: 'danger' }]}
                    />
                  ) : (
                    <View style={styles.number}>
                      <TextField
                        label={check.label}
                        labelHidden
                        value={answers[check.id]?.value ?? ''}
                        onChangeText={text => answer(check.id, { value: amountInput(text) })}
                        keyboardType="decimal-pad"
                        placeholder={t('batches.value')}
                        style={[styles.numberValue, result && !result.passed ? { color: colors.danger } : null]}
                      />
                    </View>
                  )}
                </View>
              );
            })}
          </List>
        </View>
      ) : null}

      <Sheet visible={holding} onClose={() => setHolding(false)} title={t('batches.holdTitle', { lot: batch.lot.name })} subtitle={t('batches.holdBody')}>
        <View style={styles.sheet}>
          <TextField
            label={t('batches.reason')}
            placeholder={t('batches.reasonPlaceholder')}
            value={reason}
            onChangeText={text => { setReason(text); setReasonMissing(false); }}
            multiline
            maxLength={500}
            style={styles.reason}
            error={reasonMissing ? t('batches.reasonNeeded') : fieldError(error, 'reason')}
          />
          {error && !fieldError(error, 'reason') ? <Notice tone="danger" message={errorText(t, error)} /> : null}
          <Button label={t('batches.hold')} variant="danger" onPress={() => decide('hold')} loading={busy === 'hold'} disabled={!online || Boolean(busy)} />
          <Button label={t('common.cancel')} variant="outline" onPress={() => setHolding(false)} />
        </View>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.sm },
  headingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  heading: { fontSize: 15, fontWeight: '800' },
  progress: { fontSize: 12.5, fontWeight: '700' },
  check: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, minHeight: 64 },
  flex: { flex: 1 },
  checkLabel: { fontSize: 14, fontWeight: '800' },
  range: { fontSize: 12, marginTop: 2 },
  number: { width: 108 },
  numberValue: { textAlign: 'right', fontWeight: '800', fontVariant: ['tabular-nums'] },
  buttons: { flexDirection: 'row', gap: Spacing.sm },
  sheet: { gap: Spacing.md, paddingTop: Spacing.sm },
  reason: { minHeight: 88, textAlignVertical: 'top' },
});
