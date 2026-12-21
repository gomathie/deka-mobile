import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Header } from '@/components/header';
import { List, ListRow } from '@/components/list';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { ErrorView, LoadingView } from '@/components/state-views';
import { Stepper } from '@/components/stepper';
import type { FactoryDay } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { formatDate, formatQuantity } from '@/lib/format';
import { useApp, useServerQuery } from '@/state/app';

// Plan 13 §6.6: the manager counts the bags on the floor and closes the day.
// Every figure is the server's; the phone only shows them and sends the count.
// Online only (protected decision "Offline writes"). Closing waits for every
// shift; loads waiting for an invoice carry over and do not block.
export default function DayClose() {
  const { t, i18n } = useTranslation();
  const { api, online, newKey } = useApp();
  const queryClient = useQueryClient();
  const lang = i18n.language;
  const query = useServerQuery(['gate-day'], api.gateDay);
  const [count, setCount] = useState('');
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [closed, setClosed] = useState<FactoryDay>();
  const key = useRef(newKey());
  const back = <Header back={t('gate.day.back')} />;

  if (query.isPending) return <Screen header={back}><LoadingView /></Screen>;
  if (query.error) return <Screen header={back}><ErrorView error={query.error} onRetry={() => query.refetch()} /></Screen>;
  const shown = closed ?? query.data!.data.data;
  const bags = (n: string) => t('gate.day.bags', { n: formatQuantity(n, lang) });
  const title = t('gate.day.title', { date: formatDate(shown.date, lang) });

  async function close() {
    const value = Number(count);
    if (count === '' || !Number.isInteger(value) || value < 0) { setMissing(true); return; }
    setBusy(true);
    setError(undefined);
    try {
      const answer = await api.closeDay(shown.date, { floor_count: value }, key.current);
      await queryClient.invalidateQueries({ predicate: q => q.queryKey.includes('gate-day') });
      setClosed(answer.data);
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  const figures = (
    <List>
      <ListRow title={t('gate.day.opening')} value={bags(shown.opening)} />
      <ListRow title={t('gate.day.produced')} value={bags(shown.produced)} />
      <ListRow title={t('gate.day.loadedWith')} value={bags(shown.loaded_with_invoice)} />
      <ListRow title={t('gate.day.loadedWithout')} value={bags(shown.loaded_without_invoice)} />
      {shown.truck_loads !== null ? <ListRow title={t('gate.day.trucks')} value={bags(shown.truck_loads)} /> : null}
      <ListRow title={t('gate.day.expected')} value={bags(shown.expected_closing)} valueNote={t('gate.fromDeka')} />
      {shown.floor_count !== null ? <ListRow title={t('gate.day.counted')} value={bags(shown.floor_count)} /> : null}
      {shown.difference !== null ? <ListRow title={t('gate.handover.difference')} value={bags(shown.difference)} valueNote={t('gate.fromDeka')} /> : null}
    </List>
  );

  if (shown.state === 'closed') {
    const off = shown.difference !== null && Number(shown.difference) !== 0;
    return (
      <Screen gap={12} header={<Header title={t('gate.day.closed')} subtitle={title} />} footer={<Button label={t('gate.done')} onPress={() => router.back()} />}>
        {figures}
        <Notice tone={off ? 'problem' : 'good'} message={off ? t('gate.handover.short') : t('gate.handover.even')} />
      </Screen>
    );
  }

  // A shift still open: the server refuses closing, so say why before the count is typed.
  const blocked = shown.open_shifts.length > 0;
  return (
    <Screen
      gap={12}
      onRefresh={() => query.refetch()}
      refreshing={query.isRefetching}
      header={<Header back={t('gate.day.back')} title={title} subtitle={t('gate.day.subtitle')} />}
      footer={
        <>
          {!online ? <Notice tone="problem" message={t('gate.day.needsNetwork')} /> : null}
          {error ? <Notice tone="problem" message={errorText(t, error)} /> : null}
          <Button label={t('gate.day.close')} icon="checkmark" onPress={close} loading={busy} disabled={!online || blocked} />
        </>
      }>
      {figures}
      {blocked ? <Notice tone="problem" message={t('gate.day.shiftOpen', { names: shown.open_shifts.map(s => s.name).join(', ') })} /> : null}
      {shown.waiting_for_invoice > 0 ? <Notice tone="sand" icon="document-text-outline" message={t('gate.day.waitingCarry', { n: formatQuantity(shown.waiting_for_invoice, lang) })} /> : null}
      <Stepper label={t('gate.day.floorCount')} value={count} size="big" onChange={text => { setCount(text); setMissing(false); }} error={missing ? t('gate.day.countMissing') : undefined} hint={t('gate.day.countHint')} />
    </Screen>
  );
}
