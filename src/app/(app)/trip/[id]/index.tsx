import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Hint } from '@/components/card';
import { Header } from '@/components/header';
import { List, ListRow } from '@/components/list';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { ConfirmSheet } from '@/components/sheet';
import { ErrorView, LoadingView } from '@/components/state-views';
import { Text } from '@/components/text';
import { stopOutcome, stopOutcomeTone, stopTitle, tripStateTone, waitingFor } from '@/lib/driver';
import { errorText } from '@/lib/errors';
import { formatTime } from '@/lib/format';
import { saveGateWrite } from '@/lib/gate';
import { useApp, useServerQuery } from '@/state/app';

// One trip (plan M3): start it, finish it, then each stop. The buttons are
// the server's actions for this trip (lead's contract, v1.25.19); start and
// finish carry no reading. Both may wait on the phone (protected decision
// "Offline writes", driver writes unparked 2026-12-22); a write still waiting
// shows as "waiting to send", never as done.
export default function TripScreen() {
  const { t, i18n } = useTranslation();
  const { api, queue, online, newKey, outbox } = useApp();
  const queryClient = useQueryClient();
  const lang = i18n.language;
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const query = useServerQuery(['trip', id], () => api.trip(id), { enabled: id > 0 });
  const trip = query.data?.data.data;
  const [asking, setAsking] = useState<'start' | 'complete'>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [warnings, setWarnings] = useState<string[]>([]);
  const key = useRef(newKey());

  if (query.isPending) return <Screen header={<Header back={t('driver.title')} />}><LoadingView /></Screen>;
  if (query.error || !trip) return <Screen header={<Header back={t('driver.title')} />}><ErrorView error={query.error} onRetry={() => query.refetch()} /></Screen>;

  const startWaiting = waitingFor(outbox, api.tripStartPath(trip.id), ['trip_start']);
  const completeWaiting = waitingFor(outbox, api.tripCompletePath(trip.id), ['trip_complete']);
  const waiting = Boolean(startWaiting || completeWaiting);
  // A start waiting here counts as started, so finish is offered next.
  const canStart = trip.actions.start && !startWaiting;
  const canComplete = (trip.actions.complete || (Boolean(startWaiting) && trip.state === 'dispatched')) && !completeWaiting;

  function ask(action: 'start' | 'complete') {
    key.current = newKey();
    setError(undefined);
    setAsking(action);
  }

  async function save() {
    if (!asking || !trip) return;
    setBusy(true);
    setError(undefined);
    try {
      const result = await saveGateWrite({ online, queue, write: api.gateWrite }, {
        kind: asking === 'start' ? 'trip_start' : 'trip_complete',
        path: asking === 'start' ? api.tripStartPath(trip.id) : api.tripCompletePath(trip.id),
        // When it happened on the phone (lead, v1.25.22: `happened_at` on
        // every driver write), so a write kept offline keeps its own time.
        // The server refuses a time over 72 hours old: kept and shown.
        body: { happened_at: new Date().toISOString() },
        label: `${trip.name} · ${asking === 'start' ? t('driver.start') : t('driver.finish')}`,
        key: key.current,
      });
      if (!result.queued) await queryClient.invalidateQueries({ predicate: q => q.queryKey.includes('trip') || q.queryKey.includes('trips') });
      setWarnings(result.warnings);
      setAsking(undefined);
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  const vehicle = trip.vehicle ? `${trip.vehicle.name} · ${trip.vehicle.registration}` : undefined;

  return (
    <Screen
      gap={12}
      onRefresh={() => query.refetch()}
      refreshing={query.isRefetching}
      header={<Header back={t('driver.title')} title={trip.name} subtitle={vehicle} />}
      footer={
        <>
          {canStart ? <Button label={t('driver.start')} icon="play-outline" onPress={() => ask('start')} /> : null}
          {canComplete ? <Button label={t('driver.finish')} icon="flag-outline" variant="plain" onPress={() => ask('complete')} /> : null}
          {trip.actions.fuel || (startWaiting && trip.vehicle) ? (
            <Button label={t('driver.fuel')} icon="water-outline" variant="quiet"
              onPress={() => router.push({ pathname: '/fuel', params: { trip: String(trip.id), registration: trip.vehicle?.registration ?? '' } })} />
          ) : null}
          {trip.actions.problem ? (
            <Button label={t('driver.problem')} icon="alert-circle-outline" variant="quiet"
              onPress={() => router.push({ pathname: '/trip-problem', params: { trip: String(trip.id), name: trip.name } })} />
          ) : null}
        </>
      }>
      <Badge label={waiting ? t('driver.waiting') : trip.state_label} tone={waiting ? 'waiting' : tripStateTone(trip.state)} />
      {warnings.map(warning => <Notice key={warning} tone="sand" message={warning} />)}
      {waiting ? <Notice tone="waiting" message={t('gate.savedOffline')} /> : null}
      {trip.planned_start_at || trip.actual_start_at || trip.actual_end_at ? (
        <List>
          {trip.planned_start_at && !trip.actual_start_at ? <ListRow title={t('driver.plannedAt', { time: formatTime(trip.planned_start_at, lang) })} icon="time-outline" /> : null}
          {trip.actual_start_at ? <ListRow title={t('driver.startedAt', { time: formatTime(trip.actual_start_at, lang) })} icon="play-outline" /> : null}
          {trip.actual_end_at ? <ListRow title={t('driver.finishedAt', { time: formatTime(trip.actual_end_at, lang) })} icon="flag-outline" /> : null}
        </List>
      ) : null}
      <Text size={17} weight={600} accessibilityRole="header">{t('driver.stopsTitle')}</Text>
      <List>
        {trip.stops.map(stop => {
          const sent = waitingFor(outbox, api.stopDeliverPath(trip.id, stop.id), ['delivery_proof'])
            || waitingFor(outbox, api.stopFailPath(trip.id, stop.id), ['stop_problem']);
          const outcome = stopOutcome(stop);
          return (
            <ListRow
              key={stop.id}
              icon={stop.type === 'pickup' ? 'cube-outline' : 'location-outline'}
              title={`${stop.sequence}. ${stopTitle(stop)}`}
              subtitle={stop.shipment?.destination ?? undefined}
              chip={sent ? { label: t('driver.waiting'), tone: 'waiting' } : { label: t(`driver.stopStates.${outcome}`), tone: stopOutcomeTone(outcome) }}
              onPress={() => router.push({ pathname: '/trip/[id]/stop/[stop]', params: { id: String(trip.id), stop: String(stop.id) } })}
            />
          );
        })}
      </List>
      {query.data?.fromCache ? <Hint>{t('common.savedCopy', { time: formatTime(query.data.savedAt, lang) })}</Hint> : null}

      <ConfirmSheet
        visible={asking !== undefined}
        onClose={() => setAsking(undefined)}
        title={asking === 'complete' ? t('driver.finishTitle', { name: trip.name }) : t('driver.startTitle', { name: trip.name })}
        subtitle={vehicle}
        label={asking === 'complete' ? t('driver.finish') : t('driver.start')}
        icon={asking === 'complete' ? 'flag-outline' : 'play-outline'}
        onConfirm={save}
        busy={busy}
        problem={error ? errorText(t, error) : undefined}>
        {!online ? <Notice tone="waiting" message={t('gate.offlineOk')} /> : null}
      </ConfirmSheet>
    </Screen>
  );
}
