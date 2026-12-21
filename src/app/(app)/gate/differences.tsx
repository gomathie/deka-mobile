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

// Plan 13 §6.7 (GF-9), names as the lead set them (2026-12-21): one list for
// bags, finished water and money short or over. A manager decides each once:
// write it off, or charge a person (the suggested one first), always with a reason. A surplus can only
// be written off, so the phone offers no charge for it. Decided once, so the
// phone asks once more; online only (protected decision "Offline writes").
export default function Differences() {
  const { t, i18n } = useTranslation();
  const { api, online, newKey, company } = useApp();
  const queryClient = useQueryClient();
  const lang = i18n.language;
  const query = useServerQuery(['gate-differences'], api.differences);
  // A replaced row (a bag check corrected before anyone decided) is not shown (lead, GF-9).
  const rows = (query.data?.data.data ?? []).filter(row => row.state === 'open');
  const [chosenId, setChosenId] = useState<number>();
  const [asking, setAsking] = useState<Decision>();
  const people = useServerQuery(['gate-people'], api.differencePeople, { enabled: asking === 'charge' });
  const [personId, setPersonId] = useState<number>();
  const [reason, setReason] = useState('');
  const [missing, setMissing] = useState<{ reason?: boolean; person?: boolean }>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [decided, setDecided] = useState<string>();
  const key = useRef(newKey());

  const chosen = rows.find(row => row.id === chosenId);
  const kind = (row: Difference) => t(`gate.differences.kinds.${row.kind}`);
  const size = (row: Difference) =>
    row.amount !== null ? formatMoney(row.amount, row.currency ?? company?.currency ?? '', lang) : t('gate.day.bags', { n: formatQuantity(row.quantity, lang) });
  const surplus = (row: Difference) => row.kind.endsWith('_over');
  const person = people.data?.data.data.find(p => p.id === personId) ?? (chosen?.person?.id === personId ? chosen?.person : undefined);

  function choose(row: Difference) {
    setChosenId(row.id === chosenId ? undefined : row.id);
    setPersonId(row.person?.id);
    setReason('');
    setMissing({});
    setError(undefined);
    setDecided(undefined);
    key.current = newKey();
  }

  async function decide() {
    if (!chosen || !asking) return;
    const gaps = { reason: !reason.trim(), person: asking === 'charge' && !personId };
    setMissing(gaps);
    if (gaps.reason || gaps.person) return;
    setBusy(true);
    setError(undefined);
    try {
      await api.decideDifference(chosen.id, { decision: asking, reason: reason.trim(), charged_user_id: asking === 'charge' ? personId : undefined }, key.current);
      await queryClient.invalidateQueries({ predicate: q => q.queryKey.includes('gate-differences') });
      setDecided(asking === 'charge' ? t('gate.differences.charged', { name: person?.name ?? '' }) : t('gate.differences.writtenOff'));
      setAsking(undefined);
      setChosenId(undefined);
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  const problem = !online ? t('gate.differences.needsNetwork') : error && !fieldError(error, 'reason') ? errorText(t, error) : undefined;
  const subtitle = chosen ? `${kind(chosen)} · ${size(chosen)} · ${t('gate.differences.final')}` : undefined;
  const reasonField = (
    <TextField
      label={t('gate.differences.reason')}
      value={reason}
      onChangeText={value => { setReason(value); setMissing({ ...missing, reason: false }); }}
      multiline
      maxLength={2000}
      error={missing.reason ? t('gate.differences.reasonNeeded') : fieldError(error, 'reason')}
    />
  );

  return (
    <Screen
      gap={12}
      onRefresh={() => query.refetch()}
      refreshing={query.isRefetching}
      header={<Header back={t('gate.differences.back')} title={t('gate.differences.title')} subtitle={t('gate.differences.subtitle')} />}
      footer={chosen ? (
        <View style={{ gap: 8 }}>
          {!surplus(chosen) ? <Button label={t('gate.differences.charge')} icon="person-outline" onPress={() => setAsking('charge')} disabled={!online} /> : null}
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
              title={kind(row)}
              value={size(row)}
              subtitle={[row.source, row.person?.name, formatDate(row.date, lang)].filter(Boolean).join(' · ')}
              chip={row.after_closing ? { label: t('gate.differences.afterClosing'), tone: 'waiting' } : undefined}
              accessibilityLabel={`${kind(row)}, ${size(row)}`}
              onPress={() => choose(row)} />
          ))}
        </List>
      )}

      <ConfirmSheet
        visible={asking === 'charge'}
        onClose={() => setAsking(undefined)}
        title={t('gate.differences.chargeTitle')}
        subtitle={subtitle}
        label={person ? t('gate.differences.chargeName', { name: person.name }) : t('gate.differences.charge')}
        icon="person-outline"
        onConfirm={decide}
        busy={busy}
        disabled={!online}
        problem={problem}>
        {people.isPending ? <LoadingView /> : people.error ? <Notice tone="problem" message={errorText(t, people.error)} /> : (
          <List>
            {(people.data?.data.data ?? []).map(p => (
              <ListRow key={p.id} icon={p.id === personId ? 'checkmark-circle' : 'person-outline'} tone={p.id === personId ? 'good' : 'neutral'} title={p.name}
                accessibilityLabel={p.id === personId ? t('gate.money.chosen', { name: p.name }) : p.name}
                onPress={() => { setPersonId(p.id); setMissing({ ...missing, person: false }); }} />
            ))}
          </List>
        )}
        {missing.person ? <Notice tone="problem" message={t('gate.differences.personNeeded')} /> : null}
        {reasonField}
      </ConfirmSheet>
      <ConfirmSheet
        visible={asking === 'write_off'}
        onClose={() => setAsking(undefined)}
        title={t('gate.differences.writeOffTitle')}
        subtitle={subtitle}
        label={t('gate.differences.writeOff')}
        danger
        onConfirm={decide}
        busy={busy}
        disabled={!online}
        problem={problem}>
        {reasonField}
      </ConfirmSheet>
    </Screen>
  );
}
