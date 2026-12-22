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
import { TextField } from '@/components/text-field';
import { odometerValue, stopStateTone, tripStateTone, waitingFor } from '@/lib/driver';
import { errorText, fieldError } from '@/lib/errors';
import { formatQuantity, formatTime } from '@/lib/format';
import { saveGateWrite } from '@/lib/gate';
import { useApp, useServerQuery } from '@/state/app';

// One trip (plan M3): start it and finish it with the odometer, then each
// stop. Start and finish may wait on the phone with the time they happened
// (protected decision "Offline writes", driver writes unparked 2026-12-22);
// a write still waiting shows as "waiting to send", never as done.
export default function TripScreen() {
  const { t, i18n } = useTranslation();
  const { api, queue, online, newKey, outbox } = useApp();
  const queryClient = useQueryClient();
  const lang = i18n.language;
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const query = useServerQuery(['trip', id], () => api.trip(id), { enabled: id > 0 });
  const trip = query.data?.data.data;
  const [asking, setAsking] = useState<'start' | 'complete'>();
  const [reading, setReading] = useState('');
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [warnings, setWarnings] = useState<string[]>([]);
  const key = useRef(newKey());

  if (query.isPending) return <Screen header={<Header back={t('driver.title')} />}><LoadingView /></Screen>;
  if (query.error || !trip) return <Screen header={<Header back={t('driver.title')} />}><ErrorView error={query.error} onRetry={() => query.refetch()} /></Screen>;

  const startWaiting = waitingFor(outbox, api.tripStartPath(trip.id), ['trip_start']);
  const completeWaiting = waitingFor(outbox, api.tripCompletePath(trip.id), ['trip_complete']);
  // Started on the server, or started here and waiting to send.
  const started = trip.state !== 'planned' || Boolean(startWaiting);
  const finished = trip.state === 'done' || Boolean(completeWaiting);

  function ask(action: 'start' | 'complete') {
    key.current = newKey();
    setReading('');
    setMissing(false);
    setError(undefined);
    setAsking(action);
  }

  async function save() {
    if (!asking || !trip) return;
    const value = odometerValue(reading);
    setMissing(!value);
    if (!value) return;
    setBusy(true);
    setError(undefined);
    try {
      const result = await saveGateWrite({ online, queue, write: api.gateWrite }, {
        kind: asking === 'start' ? 'trip_start' : 'trip_complete',
        path: asking === 'start' ? api.tripStartPath(trip.id) : api.tripCompletePath(trip.id),
        // The time it happened, from the phone: a reading sent later keeps its own time.
        body: { odometer: value, captured_at: new Date().toISOString() },
        label: `${trip.name} · ${asking === 'start' ? t('driver.start') : t('driver.finish')} · ${value} km`,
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

  const problem = error && !fieldError(error, 'odometer') ? errorText(t, error) : undefined;
  const stateLabel = finished && trip.state !== 'done' ? t('driver.waiting') : started && trip.state === 'planned' ? t('driver.waiting') : t(`driver.states.${trip.state}`);

  return (
    <Screen
      gap={12}
      onRefresh={() => query.refetch()}
      refreshing={query.isRefetching}
      header={<Header back={t('driver.title')} title={trip.name} subtitle={trip.vehicle?.registration ?? undefined} />}
      footer={
        <>
          {!started ? <Button label={t('driver.start')} icon="play-outline" onPress={() => ask('start')} /> : null}
          {started && !finished ? <Button label={t('driver.finish')} icon="flag-outline" variant="plain" onPress={() => ask('complete')} /> : null}
          {trip.vehicle ? (
            <Button label={t('driver.fuel')} icon="water-outline" variant="quiet"
              onPress={() => router.push({ pathname: '/fuel', params: { vehicle: String(trip.vehicle!.id), registration: trip.vehicle!.registration } })} />
          ) : null}
        </>
      }>
      <Badge label={stateLabel} tone={startWaiting || completeWaiting ? 'waiting' : tripStateTone(trip.state)} />
      {warnings.map(warning => <Notice key={warning} tone="sand" message={warning} />)}
      {startWaiting || completeWaiting ? <Notice tone="waiting" message={t('gate.savedOffline')} /> : null}
      {trip.started_at || trip.completed_at ? (
        <List>
          {trip.started_at ? <ListRow title={t('driver.startedAt', { time: formatTime(trip.started_at, lang), km: formatQuantity(trip.odometer_start, lang) })} icon="play-outline" /> : null}
          {trip.completed_at ? <ListRow title={t('driver.finishedAt', { time: formatTime(trip.completed_at, lang), km: formatQuantity(trip.odometer_end, lang) })} icon="flag-outline" /> : null}
        </List>
      ) : null}
      <Text size={17} weight={600} accessibilityRole="header">{t('driver.stopsTitle')}</Text>
      <List>
        {trip.stops.map(stop => {
          const done = waitingFor(outbox, api.stopProofPath(stop.id), ['delivery_proof']);
          return (
            <ListRow
              key={stop.id}
              icon="location-outline"
              title={`${stop.sequence}. ${stop.customer?.name ?? stop.address ?? ''}`}
              subtitle={stop.customer ? stop.address ?? undefined : undefined}
              chip={done && stop.state === 'pending' ? { label: t('driver.waiting'), tone: 'waiting' } : { label: t(`driver.stopStates.${stop.state}`), tone: stopStateTone(stop.state) }}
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
        subtitle={trip.vehicle?.registration ?? undefined}
        label={asking === 'complete' ? t('driver.finish') : t('driver.start')}
        icon={asking === 'complete' ? 'flag-outline' : 'play-outline'}
        onConfirm={save}
        busy={busy}
        problem={problem}>
        <TextField
          label={t('driver.odometer')}
          value={reading}
          onChangeText={text => { setReading(text); setMissing(false); }}
          keyboardType="decimal-pad"
          big
          suffix="km"
          hint={t('driver.odometerHint')}
          error={missing ? t('driver.odometerMissing') : fieldError(error, 'odometer')}
        />
        {!online ? <Notice tone="waiting" message={t('gate.offlineOk')} /> : null}
      </ConfirmSheet>
    </Screen>
  );
}
