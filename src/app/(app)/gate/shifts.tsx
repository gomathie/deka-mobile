import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Header } from '@/components/header';
import { List, ListRow } from '@/components/list';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { ConfirmSheet } from '@/components/sheet';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { errorText } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import { isKnownShift } from '@/lib/shifts';
import { useApp, useServerQuery } from '@/state/app';

const STATE_TONE = { open: 'waiting', submitted: 'sand', returned: 'good' } as const;

// Plan 13 §6.1 to §6.3, gate mode: the day's shifts. Opening one is explicit
// (plan §8a) and belongs to the business day it was opened in. Online only:
// these are not on the offline list (protected decision "Offline writes").
export default function Shifts() {
  const { t, i18n } = useTranslation();
  const { api, online, newKey } = useApp();
  const queryClient = useQueryClient();
  const lang = i18n.language;
  const query = useServerQuery(['gate-day'], api.gateDay);
  const day = query.data?.data.data;
  const [asking, setAsking] = useState(false);
  const [name, setName] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const key = useRef(newKey());
  const shiftName = (value: string) => (isKnownShift(value) ? t(`shift.shifts.${value}`) : value);

  const taken = new Set((day?.shifts ?? []).map(s => s.name));
  const free = (day?.shift_names ?? []).filter(n => !taken.has(n));

  async function open() {
    if (!day || !name) return;
    setBusy(true);
    setError(undefined);
    try {
      const answer = await api.openShift(day.date, { name }, key.current);
      await queryClient.invalidateQueries({ predicate: q => q.queryKey.includes('gate-day') });
      setAsking(false);
      key.current = newKey();
      router.push(`/gate/shift/${answer.data.id}`);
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
      header={<Header back={t('gate.shift.back')} title={t('gate.shift.listTitle')} subtitle={day ? formatDate(day.date, lang) : undefined} />}
      footer={day && day.state === 'open' && free.length ? <Button label={t('gate.shift.open')} icon="add" onPress={() => { setName(free[0]); setAsking(true); }} disabled={!online} /> : undefined}>
      {!online ? <Notice tone="problem" message={t('gate.shift.needsNetwork')} /> : null}
      {query.isPending ? (
        <LoadingView />
      ) : query.error ? (
        <ErrorView error={query.error} onRetry={() => query.refetch()} />
      ) : !day?.shifts?.length ? (
        <EmptyState icon="layers-outline" title={t('gate.shift.empty')} message={t('gate.shift.emptyBody')} />
      ) : (
        <List>
          {day.shifts.map(s => (
            <ListRow key={s.id} icon="layers-outline" title={shiftName(s.name)}
              chip={{ label: t(`gate.shift.states.${s.state}`), tone: STATE_TONE[s.state] }}
              onPress={() => router.push(`/gate/shift/${s.id}`)} />
          ))}
        </List>
      )}
      <ConfirmSheet
        visible={asking}
        onClose={() => setAsking(false)}
        title={t('gate.shift.openTitle')}
        label={name ? t('gate.shift.openName', { name: shiftName(name) }) : t('gate.shift.open')}
        icon="add"
        onConfirm={open}
        busy={busy}
        disabled={!online || !name}
        problem={error ? errorText(t, error) : undefined}>
        <List>
          {free.map(n => (
            <ListRow key={n} icon={n === name ? 'checkmark-circle' : 'layers-outline'} tone={n === name ? 'good' : 'neutral'} title={shiftName(n)}
              accessibilityLabel={n === name ? t('gate.money.chosen', { name: shiftName(n) }) : shiftName(n)}
              onPress={() => setName(n)} />
          ))}
        </List>
      </ConfirmSheet>
    </Screen>
  );
}
