import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Header } from '@/components/header';
import { List, ListRow } from '@/components/list';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { ErrorView, LoadingView } from '@/components/state-views';
import { Stepper } from '@/components/stepper';
import type { FactoryShift } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { formatQuantity } from '@/lib/format';
import { useApp, useServerQuery } from '@/state/app';

// Plan 13 §6.3: the office counts the outer bags that come back. The server
// knows what should come back (issued minus finished minus waste), moves the
// counted bags to the store and writes the bag check; a gap goes to the
// differences list. Nothing is forced to balance. Online only.
export default function BagReturn() {
  const { t, i18n } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const shiftId = Number(id);
  const { api, online, newKey } = useApp();
  const queryClient = useQueryClient();
  const lang = i18n.language;
  const query = useServerQuery(['gate-shift', shiftId], () => api.factoryShift(shiftId));
  const [count, setCount] = useState('');
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [done, setDone] = useState<FactoryShift>();
  const key = useRef(newKey());
  const back = <Header back={t('gate.shift.backShift')} />;

  if (query.isPending) return <Screen header={back}><LoadingView /></Screen>;
  if (query.error) return <Screen header={back}><ErrorView error={query.error} onRetry={() => query.refetch()} /></Screen>;
  const shift = query.data!.data.data;
  const bags = (n: string) => t('gate.day.bags', { n: formatQuantity(n, lang) });

  if (done?.bag_check) {
    const off = Number(done.bag_check.difference) !== 0;
    return (
      <Screen gap={12} header={<Header title={t('gate.shift.returnDone')} />} footer={<Button label={t('gate.done')} onPress={() => router.back()} />}>
        <List>
          <ListRow title={t('gate.shift.expectedReturn')} value={bags(done.bag_check.expected_return)} valueNote={t('gate.fromDeka')} />
          <ListRow title={t('gate.shift.returned')} value={bags(done.bag_check.actual_return)} />
          <ListRow title={t('gate.handover.difference')} value={bags(done.bag_check.difference)} valueNote={t('gate.fromDeka')} />
        </List>
        <Notice tone={off ? 'problem' : 'good'} message={off ? t('gate.handover.short') : t('gate.handover.even')} />
      </Screen>
    );
  }

  async function save() {
    const value = Number(count);
    if (count === '' || !Number.isInteger(value) || value < 0) { setMissing(true); return; }
    setBusy(true);
    setError(undefined);
    try {
      const answer = await api.returnBags(shiftId, { outer_bags: value }, key.current);
      await queryClient.invalidateQueries({ predicate: q => q.queryKey.includes('gate-shift') || q.queryKey.includes('gate-differences') });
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
      header={<Header back={t('gate.shift.backShift')} title={t('gate.shift.countReturn')} subtitle={t('gate.shift.returnSub')} />}
      footer={
        <>
          {!online ? <Notice tone="problem" message={t('gate.shift.needsNetwork')} /> : null}
          {error ? <Notice tone="problem" message={errorText(t, error)} /> : null}
          <Button label={t('gate.shift.returnSave')} icon="checkmark" onPress={save} loading={busy} disabled={!online} />
        </>
      }>
      <List>
        <ListRow title={t('gate.shift.expectedReturn')} value={bags(shift.figures.expected_return)} valueNote={t('gate.fromDeka')} />
      </List>
      <Stepper label={t('gate.shift.returned')} value={count} size="big" onChange={text => { setCount(text); setMissing(false); }} error={missing ? t('gate.day.countMissing') : undefined} />
    </Screen>
  );
}
