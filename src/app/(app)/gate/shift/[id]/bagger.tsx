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
import { Text } from '@/components/text';
import { errorText } from '@/lib/errors';
import { useApp, useServerQuery } from '@/state/app';

// Plan 13 §6.2 and §8a: one bagger's line at a time (`PUT bagger-lines/{id}`),
// never the whole list, so an older copy on another phone cannot wipe the
// other lines. The server works out finished (assigned minus unused).
// Exchanges are information only: the shift's waste count is the one used.
export default function BaggerLine() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ id: string; bagger?: string }>();
  const shiftId = Number(params.id);
  const { api, online, newKey } = useApp();
  const queryClient = useQueryClient();
  const baggers = useServerQuery(['gate-baggers'], api.baggers);
  const shift = useServerQuery(['gate-shift', shiftId], () => api.factoryShift(shiftId));
  const [baggerId, setBaggerId] = useState<number | undefined>(params.bagger ? Number(params.bagger) : undefined);
  const line = shift.data?.data.data.lines.find(l => l.bagger.id === baggerId);
  const [edits, setEdits] = useState<{ assigned?: string; unused?: string; exchanges?: string }>({});
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const key = useRef(newKey());
  const back = <Header back={t('gate.shift.backShift')} />;

  if (baggers.isPending || shift.isPending) return <Screen header={back}><LoadingView /></Screen>;
  const failed = baggers.error ?? shift.error;
  if (failed) return <Screen header={back}><ErrorView error={failed} onRetry={() => { baggers.refetch(); shift.refetch(); }} /></Screen>;

  const assigned = edits.assigned ?? line?.assigned ?? '';
  const unused = edits.unused ?? line?.unused ?? '';
  const exchanges = edits.exchanges ?? line?.exchanges ?? '';
  const chosen = baggers.data?.data.data.find(b => b.id === baggerId) ?? line?.bagger;

  async function save() {
    if (!baggerId) return;
    if (assigned === '' || unused === '') { setMissing(true); return; }
    setBusy(true);
    setError(undefined);
    try {
      await api.saveBaggerLine(shiftId, baggerId, { assigned: Number(assigned), unused: Number(unused), exchanges: exchanges === '' ? null : Number(exchanges) }, key.current);
      await queryClient.invalidateQueries({ predicate: q => q.queryKey.includes('gate-shift') });
      router.back();
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      gap={12}
      header={<Header back={t('gate.shift.backShift')} title={chosen?.name ?? t('gate.shift.addBagger')} subtitle={t('gate.shift.baggerSub')} />}
      footer={baggerId ? (
        <>
          {!online ? <Notice tone="problem" message={t('gate.shift.needsNetwork')} /> : null}
          {error ? <Notice tone="problem" message={errorText(t, error)} /> : null}
          <Button label={t('gate.shift.saveLine')} icon="checkmark" onPress={save} loading={busy} disabled={!online} />
        </>
      ) : undefined}>
      {!params.bagger ? (
        <>
          <Text size={17} weight={600} accessibilityRole="header">{t('gate.shift.whichBagger')}</Text>
          <List>
            {(baggers.data?.data.data ?? []).map(b => (
              <ListRow key={b.id} icon={b.id === baggerId ? 'checkmark-circle' : 'person-outline'} tone={b.id === baggerId ? 'good' : 'neutral'} title={b.name}
                accessibilityLabel={b.id === baggerId ? t('gate.money.chosen', { name: b.name }) : b.name}
                onPress={() => { setBaggerId(b.id); setEdits({}); setMissing(false); key.current = newKey(); }} />
            ))}
          </List>
        </>
      ) : null}
      {baggerId ? (
        <>
          <Stepper label={t('gate.shift.assigned')} value={assigned} size="big" onChange={text => { setEdits({ ...edits, assigned: text }); setMissing(false); }} error={missing && assigned === '' ? t('gate.day.countMissing') : undefined} />
          <Stepper label={t('gate.shift.unused')} value={unused} size="big" onChange={text => { setEdits({ ...edits, unused: text }); setMissing(false); }} error={missing && unused === '' ? t('gate.day.countMissing') : undefined} />
          <Stepper label={t('gate.shift.exchanges')} value={exchanges} onChange={text => setEdits({ ...edits, exchanges: text })} hint={t('gate.shift.exchangesHint')} />
        </>
      ) : null}
    </Screen>
  );
}
