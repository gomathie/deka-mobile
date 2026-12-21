import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Header } from '@/components/header';
import { List, ListRow } from '@/components/list';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { ConfirmSheet } from '@/components/sheet';
import { ErrorView, LoadingView } from '@/components/state-views';
import { Stepper } from '@/components/stepper';
import { Text } from '@/components/text';
import type { FactoryShift } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { formatQuantity, formatTime } from '@/lib/format';
import { isKnownShift } from '@/lib/shifts';
import { useApp, useServerQuery } from '@/state/app';

// Plan 13 §6.1 to §6.3, gate mode: one shift. The office issues materials and
// counts the bags back; the operator keeps the bagger register and the waste,
// then submits. Every figure (finished, bags used, film kg, expected return)
// is the server's (plan §8a): the phone computes nothing. Online only.
export default function ShiftPage() {
  const { t, i18n } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const shiftId = Number(id);
  const { api, online, newKey, access } = useApp();
  const queryClient = useQueryClient();
  const lang = i18n.language;
  const query = useServerQuery(['gate-shift', shiftId], () => api.factoryShift(shiftId));
  const [waste, setWaste] = useState<string>();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState<'waste' | 'submit'>();
  const [error, setError] = useState<unknown>();
  const [warnings, setWarnings] = useState<string[]>([]);
  const wasteKey = useRef(newKey());
  const submitKey = useRef(newKey());
  const back = <Header back={t('gate.shift.backList')} />;

  if (query.isPending) return <Screen header={back}><LoadingView /></Screen>;
  if (query.error) return <Screen header={back}><ErrorView error={query.error} onRetry={() => query.refetch()} /></Screen>;
  const shift: FactoryShift = query.data!.data.data;
  const open = shift.state === 'open';
  const bags = (n: string | null) => t('gate.day.bags', { n: formatQuantity(n ?? '0', lang) });
  const wasteText = waste ?? shift.waste ?? '';
  const refresh = () => queryClient.invalidateQueries({ predicate: q => q.queryKey.includes('gate-shift') || q.queryKey.includes('gate-day') });

  async function saveWaste() {
    setBusy('waste');
    setError(undefined);
    try {
      await api.saveWaste(shiftId, { waste: Number(wasteText) }, wasteKey.current);
      wasteKey.current = newKey();
      setWaste(undefined);
      await refresh();
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(undefined);
    }
  }

  async function submit() {
    setBusy('submit');
    setError(undefined);
    try {
      const answer = await api.submitShift(shiftId, submitKey.current);
      setWarnings(answer.warnings ?? []);
      setAsking(false);
      await refresh();
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(undefined);
    }
  }

  return (
    <Screen
      gap={12}
      onRefresh={() => query.refetch()}
      refreshing={query.isRefetching}
      header={<Header back={t('gate.shift.backList')} title={isKnownShift(shift.name) ? t(`shift.shifts.${shift.name}`) : shift.name} subtitle={t(`gate.shift.states.${shift.state}`)} />}>
      {!online ? <Notice tone="problem" message={t('gate.shift.needsNetwork')} /> : null}
      {warnings.map(w => <Notice key={w} tone="waiting" message={w} />)}
      {error && !asking ? <Notice tone="problem" message={errorText(t, error)} /> : null}

      <List>
        <ListRow title={t('gate.shift.bagsIssued')} value={bags(shift.figures.bags_issued)} />
        <ListRow title={t('gate.shift.finished')} value={bags(shift.figures.finished)} valueNote={t('gate.fromDeka')} />
        <ListRow title={t('gate.shift.waste')} value={bags(shift.figures.waste)} />
        <ListRow title={t('gate.shift.bagsUsed')} value={bags(shift.figures.bags_used)} valueNote={t('gate.fromDeka')} />
        <ListRow title={t('gate.shift.filmKg')} value={t('gate.shift.kg', { n: formatQuantity(shift.figures.film_kg, lang) })} valueNote={t('gate.fromDeka')} />
        <ListRow title={t('gate.shift.expectedReturn')} value={bags(shift.figures.expected_return)} valueNote={t('gate.fromDeka')} />
      </List>

      {access.materials ? (
        <>
          <Text size={17} weight={600} accessibilityRole="header">{t('gate.shift.materials')}</Text>
          {shift.issues.length ? (
            <List>
              {shift.issues.map(i => (
                <ListRow key={i.id} icon="cube-outline" title={t('gate.shift.issueLine', { rolls: formatQuantity(i.film_rolls, lang), kg: formatQuantity(i.film_kg, lang), bags: formatQuantity(i.outer_bags, lang) })}
                  subtitle={[i.operator?.name, formatTime(i.issued_at, lang)].filter(Boolean).join(' · ')} />
              ))}
            </List>
          ) : <Text color="textSecondary">{t('gate.shift.noIssues')}</Text>}
          {open ? <Button label={t('gate.shift.issue')} icon="cube-outline" variant="plain" onPress={() => router.push(`/gate/shift/${shiftId}/issue`)} disabled={!online} /> : null}
          {shift.state === 'submitted' ? <Button label={t('gate.shift.countReturn')} icon="return-down-back-outline" onPress={() => router.push(`/gate/shift/${shiftId}/return`)} disabled={!online} /> : null}
        </>
      ) : null}

      {shift.bag_check ? (
        <List>
          <ListRow title={t('gate.shift.expectedReturn')} value={bags(shift.bag_check.expected_return)} valueNote={t('gate.fromDeka')} />
          <ListRow title={t('gate.shift.returned')} value={bags(shift.bag_check.actual_return)} />
          <ListRow title={t('gate.handover.difference')} value={bags(shift.bag_check.difference)} valueNote={t('gate.fromDeka')} />
        </List>
      ) : null}

      {access.bagger_register ? (
        <>
          <Text size={17} weight={600} accessibilityRole="header">{t('gate.shift.register')}</Text>
          {shift.lines.length ? (
            <List>
              {shift.lines.map(l => (
                <ListRow key={l.bagger.id} icon="person-outline" title={l.bagger.name}
                  subtitle={t('gate.shift.lineSub', { assigned: formatQuantity(l.assigned, lang), unused: formatQuantity(l.unused, lang) })}
                  value={bags(l.finished)} valueNote={t('gate.fromDeka')}
                  onPress={open ? () => router.push(`/gate/shift/${shiftId}/bagger?bagger=${l.bagger.id}`) : undefined} />
              ))}
            </List>
          ) : <Text color="textSecondary">{t('gate.shift.noLines')}</Text>}
          {open ? (
            <>
              <Button label={t('gate.shift.addBagger')} icon="person-add-outline" variant="plain" onPress={() => router.push(`/gate/shift/${shiftId}/bagger`)} disabled={!online} />
              <Stepper label={t('gate.shift.wasteField')} value={wasteText} onChange={setWaste} hint={t('gate.shift.wasteHint')} />
              <Button label={t('gate.shift.saveWaste')} variant="plain" onPress={saveWaste} loading={busy === 'waste'} disabled={!online || wasteText === '' || wasteText === shift.waste} />
              <Button label={t('gate.shift.submit')} icon="checkmark" onPress={() => { setError(undefined); setAsking(true); }} disabled={!online} />
            </>
          ) : null}
        </>
      ) : null}

      <ConfirmSheet
        visible={asking}
        onClose={() => setAsking(false)}
        title={t('gate.shift.submitTitle')}
        subtitle={t('gate.shift.submitNote')}
        label={t('gate.shift.submit')}
        icon="checkmark"
        onConfirm={submit}
        busy={busy === 'submit'}
        disabled={!online}
        problem={error ? errorText(t, error) : undefined}
      />
    </Screen>
  );
}
