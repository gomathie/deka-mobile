import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Header } from '@/components/header';
import { List, ListRow } from '@/components/list';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { ConfirmSheet } from '@/components/sheet';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { TextField } from '@/components/text-field';
import type { Difference } from '@/lib/api';
import { errorText, fieldError } from '@/lib/errors';
import { formatDate, formatMoney, formatQuantity } from '@/lib/format';
import { useApp, useServerQuery } from '@/state/app';

type Decision = 'write_off' | 'charge';

// Plan 13 §6.7 (GF-9): one list for bags, finished water and money short or
// over. A manager decides each once: write it off with a reason, or charge
// the person it is on. Final, so the phone asks once more; online only
// (protected decision "Offline writes"). Charging someone else, or reversing,
// is done on the web.
export default function Differences() {
  const { t, i18n } = useTranslation();
  const { api, online, newKey } = useApp();
  const queryClient = useQueryClient();
  const lang = i18n.language;
  const query = useServerQuery(['gate-differences'], api.differences);
  const rows = query.data?.data.data ?? [];
  const [chosenId, setChosenId] = useState<number>();
  const [asking, setAsking] = useState<Decision>();
  const [reason, setReason] = useState('');
  const [reasonMissing, setReasonMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [decided, setDecided] = useState<string>();
  const key = useRef(newKey());

  const chosen = rows.find(row => row.id === chosenId);
  const size = (row: Difference) =>
    row.amount !== null ? formatMoney(row.amount, row.currency ?? '', lang) : t('gate.day.bags', { n: formatQuantity(row.quantity, lang) });

  function choose(row: Difference) {
    setChosenId(row.id === chosenId ? undefined : row.id);
    setReason('');
    setReasonMissing(false);
    setError(undefined);
    setDecided(undefined);
    key.current = newKey();
  }

  async function decide() {
    if (!chosen || !asking) return;
    if (asking === 'write_off' && !reason.trim()) { setReasonMissing(true); return; }
    setBusy(true);
    setError(undefined);
    try {
      await api.decideDifference(chosen.id, { decision: asking, reason: reason.trim() || undefined }, key.current);
      await queryClient.invalidateQueries({ predicate: q => q.queryKey.includes('gate-differences') });
      setDecided(asking === 'charge' ? t('gate.differences.charged', { name: chosen.person?.name ?? '' }) : t('gate.differences.writtenOff'));
      setAsking(undefined);
      setChosenId(undefined);
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  const problem = !online ? t('gate.differences.needsNetwork') : error && !fieldError(error, 'reason') ? errorText(t, error) : undefined;

  return (
    <Screen
      gap={12}
      onRefresh={() => query.refetch()}
      refreshing={query.isRefetching}
      header={<Header back={t('gate.differences.back')} title={t('gate.differences.title')} subtitle={t('gate.differences.subtitle')} />}
      footer={chosen ? (
        <View style={{ gap: 8 }}>
          {chosen.person ? <Button label={t('gate.differences.charge', { name: chosen.person.name })} icon="person-outline" onPress={() => setAsking('charge')} disabled={!online} /> : null}
          <Button label={t('gate.differences.writeOff')} icon="close-circle-outline" variant="plain" onPress={() => setAsking('write_off')} disabled={!online} />
        </View>
      ) : undefined}>
      {decided ? <Notice tone="good" message={decided} /> : null}
      {query.isPending ? (
        <LoadingView />
      ) : query.error ? (
        <ErrorView error={query.error} onRetry={() => query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon="scale-outline" title={t('gate.differences.empty')} message={t('gate.differences.emptyBody')} />
      ) : (
        <List>
          {rows.map(row => (
            <ListRow key={row.id} icon={row.id === chosenId ? 'checkmark-circle' : row.amount !== null ? 'cash-outline' : 'water-outline'}
              tone={row.id === chosenId ? 'good' : 'neutral'}
              title={t(`gate.differences.kinds.${row.kind}`)}
              value={size(row)}
              subtitle={[row.source, row.person?.name, formatDate(row.date, lang)].filter(Boolean).join(' · ')}
              chip={row.after_closing ? { label: t('gate.differences.afterClosing'), tone: 'waiting' } : undefined}
              accessibilityLabel={`${t(`gate.differences.kinds.${row.kind}`)}, ${size(row)}`}
              onPress={() => choose(row)} />
          ))}
        </List>
      )}

      <ConfirmSheet
        visible={asking === 'charge'}
        onClose={() => setAsking(undefined)}
        title={t('gate.differences.chargeTitle', { name: chosen?.person?.name ?? '' })}
        subtitle={chosen ? `${t(`gate.differences.kinds.${chosen.kind}`)} · ${size(chosen)} · ${t('gate.differences.final')}` : undefined}
        label={t('gate.differences.charge', { name: chosen?.person?.name ?? '' })}
        icon="person-outline"
        onConfirm={decide}
        busy={busy}
        disabled={!online}
        problem={problem}>
        <TextField label={t('gate.differences.note')} value={reason} onChangeText={setReason} multiline maxLength={2000} />
      </ConfirmSheet>
      <ConfirmSheet
        visible={asking === 'write_off'}
        onClose={() => setAsking(undefined)}
        title={t('gate.differences.writeOffTitle')}
        subtitle={chosen ? `${t(`gate.differences.kinds.${chosen.kind}`)} · ${size(chosen)} · ${t('gate.differences.final')}` : undefined}
        label={t('gate.differences.writeOff')}
        danger
        onConfirm={decide}
        busy={busy}
        disabled={!online}
        problem={problem}>
        <TextField
          label={t('gate.differences.reason')}
          value={reason}
          onChangeText={value => { setReason(value); setReasonMissing(false); }}
          multiline
          maxLength={2000}
          error={reasonMissing ? t('gate.differences.reasonNeeded') : fieldError(error, 'reason')}
        />
      </ConfirmSheet>
    </Screen>
  );
}
