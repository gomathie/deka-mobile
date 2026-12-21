import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Header } from '@/components/header';
import { JournalPick, pickedJournal } from '@/components/journal-pick';
import { List, ListRow } from '@/components/list';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import type { Handover as HandoverResult, HeldCollection } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { currencySymbol, formatMoney } from '@/lib/format';
import { useToday } from '@/lib/use-today';
import { when } from '@/lib/when';
import { useApp, useServerQuery } from '@/state/app';

const whoKey = (row: HeldCollection) => (row.collected_by ? `id:${row.collected_by.id}` : `name:${row.collected_by_name ?? ''}`);

// The office accepts security's money (A-GF-4): only then is it the company's.
// Online only (protected decision). The office types what it counted; the
// server works out what was expected and any difference, never the phone.
export default function Handover() {
  const { t, i18n } = useTranslation();
  const { api, online, newKey, company } = useApp();
  const queryClient = useQueryClient();
  const lang = i18n.language;
  const today = useToday(company?.timezone);
  const query = useServerQuery(['gate-held'], api.heldCollections);
  const rows = query.data?.data.data ?? [];
  const options = useServerQuery(['gate-options'], api.gateFormOptions);
  const journals = options.data?.data.data.journals ?? [];
  const [journalId, setJournalId] = useState<number>();
  const [journalMissing, setJournalMissing] = useState(false);
  const [who, setWho] = useState<string>();
  const [counted, setCounted] = useState('');
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [done, setDone] = useState<HandoverResult>();
  const key = useRef(newKey());
  const currency = company?.currency ?? '';

  const people = [...new Map(rows.map(row => [whoKey(row), row.collected_by?.name ?? row.collected_by_name ?? '—'])).entries()];
  const mine = rows.filter(row => whoKey(row) === who);
  const name = people.find(([k]) => k === who)?.[1] ?? '';

  if (done) {
    const short = Number(done.difference) !== 0;
    return (
      <Screen gap={12} header={<Header title={t('gate.handover.done')} subtitle={name} />} footer={<Button label={t('gate.done')} onPress={() => router.back()} />}>
        <List>
          <ListRow title={t('gate.handover.expected')} value={formatMoney(done.expected_amount, done.currency, lang)} valueNote={t('gate.fromDeka')} />
          <ListRow title={t('gate.handover.counted')} value={formatMoney(done.counted_amount, done.currency, lang)} />
          <ListRow title={t('gate.handover.difference')} value={formatMoney(done.difference, done.currency, lang)} valueNote={t('gate.fromDeka')} />
        </List>
        <Notice tone={short ? 'problem' : 'good'} message={short ? t('gate.handover.short') : t('gate.handover.even')} />
      </Screen>
    );
  }

  async function accept() {
    const value = counted.replace(/\s/g, '').replace(',', '.');
    if (!(Number(value) >= 0) || value === '') { setMissing(true); return; }
    // Lead, §8a: the handover says where the cash goes.
    const journal = pickedJournal(journals, journalId);
    if (!journal) { setJournalMissing(true); return; }
    setBusy(true);
    setError(undefined);
    try {
      const answer = await api.handover({ collection_ids: mine.map(row => row.id), counted_amount: value, journal_id: journal }, key.current);
      await queryClient.invalidateQueries({ predicate: q => q.queryKey.includes('gate-held') || q.queryKey.includes('gate-collections') });
      setDone(answer.data);
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      gap={12}
      onRefresh={() => query.refetch()}
      refreshing={query.isRefetching}
      header={<Header back={t('gate.handover.back')} title={t('gate.handover.title')} subtitle={t('gate.handover.subtitle')} />}
      footer={who ? (
        <>
          {!online ? <Notice tone="problem" message={t('gate.handover.needsNetwork')} /> : null}
          {error ? <Notice tone="problem" message={errorText(t, error)} /> : null}
          <Button label={t('gate.handover.accept', { name })} icon="checkmark" onPress={accept} loading={busy} disabled={!online} />
        </>
      ) : undefined}>
      {query.isPending ? (
        <LoadingView />
      ) : query.error ? (
        <ErrorView error={query.error} onRetry={() => query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon="wallet-outline" title={t('gate.handover.empty')} message={t('gate.handover.emptyBody')} />
      ) : (
        <>
          <Text size={17} weight={600} accessibilityRole="header">{t('gate.handover.who')}</Text>
          <List>
            {people.map(([k, label]) => (
              <ListRow key={k} icon={k === who ? 'checkmark-circle' : 'person-outline'} tone={k === who ? 'good' : 'neutral'} title={label}
                accessibilityLabel={k === who ? t('gate.money.chosen', { name: label }) : label}
                onPress={() => { setWho(k); setCounted(''); setMissing(false); key.current = newKey(); }} />
            ))}
          </List>
          {who ? (
            <>
              <Text size={17} weight={600} accessibilityRole="header">{t('gate.handover.records', { name })}</Text>
              <List>
                {mine.map(row => (
                  <ListRow key={row.id} icon="cash-outline" tone="sand"
                    title={formatMoney(row.amount, row.currency ?? currency, lang)}
                    subtitle={[t(`gate.method.${row.method}`), row.reference, when(row.collected_at, lang, today, t('common.today'))].filter(Boolean).join(' · ')}
                    chip={row.source === 'reported_by_phone' ? { label: t('gate.money.byPhone'), tone: 'waiting' } : undefined} />
                ))}
              </List>
              {mine.some(row => row.source === 'reported_by_phone') ? <Notice tone="sand" icon="call-outline" message={t('gate.handover.checkInPerson', { name })} /> : null}
              <TextField label={t('gate.handover.countedField')} value={counted} onChangeText={text => { setCounted(text); setMissing(false); }} keyboardType="decimal-pad" big prefix={currencySymbol(currency, lang)} error={missing ? t('gate.money.amountMissing') : undefined} hint={t('gate.handover.countHint')} />
              <JournalPick journals={journals} value={journalId} onChange={id => { setJournalId(id); setJournalMissing(false); }} missing={journalMissing} />
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}
