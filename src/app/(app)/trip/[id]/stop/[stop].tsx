import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Linking, StyleSheet } from 'react-native';

import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { GateSaved } from '@/components/gate-saved';
import { Header } from '@/components/header';
import { List, ListRow } from '@/components/list';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { ConfirmSheet } from '@/components/sheet';
import { ErrorView, LoadingView } from '@/components/state-views';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { readPlace, stopOutcome, stopOutcomeTone, stopTitle, takePhoto, waitingFor } from '@/lib/driver';
import { errorText, fieldError } from '@/lib/errors';
import { formatTime } from '@/lib/format';
import { saveGateWrite } from '@/lib/gate';
import { useApp, useServerQuery } from '@/state/app';

// One stop (plan M3): proof of delivery (who received it, an optional ID
// reference, one photo, where the phone was, a note) or "not delivered" with
// a reason (lead's contract, v1.25.19). Both may wait on the phone
// (protected decision "Offline writes", driver writes unparked 2026-12-22).
// The buttons are the server's actions for this stop: a delivery stop of a
// trip on the road whose shipment is out for delivery.
export default function StopScreen() {
  const { t, i18n } = useTranslation();
  const { api, queue, online, newKey, outbox } = useApp();
  const queryClient = useQueryClient();
  const lang = i18n.language;
  const params = useLocalSearchParams<{ id: string; stop: string }>();
  const tripId = Number(params.id);
  const stopId = Number(params.stop);
  const query = useServerQuery(['trip', tripId], () => api.trip(tripId), { enabled: tripId > 0 });
  const trip = query.data?.data.data;
  const stop = trip?.stops.find(s => s.id === stopId);
  const [recipient, setRecipient] = useState('');
  const [reference, setReference] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [failing, setFailing] = useState(false);
  const [reason, setReason] = useState('');
  const [missing, setMissing] = useState<{ recipient?: boolean; reason?: boolean }>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [saved, setSaved] = useState<{ title: string; queued: boolean; warnings: string[] }>();
  const deliverKey = useRef(newKey());
  const failKey = useRef(newKey());

  if (saved) return <GateSaved {...saved} />;
  if (query.isPending) return <Screen header={<Header back={t('driver.stopsTitle')} />}><LoadingView /></Screen>;
  if (query.error || !trip || !stop) return <Screen header={<Header back={t('driver.stopsTitle')} />}><ErrorView error={query.error} onRetry={() => query.refetch()} /></Screen>;

  const sent = waitingFor(outbox, api.stopDeliverPath(trip.id, stop.id), ['delivery_proof'])
    || waitingFor(outbox, api.stopFailPath(trip.id, stop.id), ['stop_problem']);
  const open = (stop.actions.deliver || stop.actions.fail) && !sent;
  // Started here and waiting to send: the server cannot offer delivery yet.
  const startWaiting = Boolean(waitingFor(outbox, api.tripStartPath(trip.id), ['trip_start']));
  const outcome = stopOutcome(stop);
  const title = stopTitle(stop);

  async function deliver() {
    if (!stop || !trip) return;
    setMissing({ recipient: !recipient.trim() });
    if (!recipient.trim()) return;
    setBusy(true);
    setError(undefined);
    try {
      const place = await readPlace();
      const result = await saveGateWrite({ online, queue, write: api.gateWrite }, {
        kind: 'delivery_proof',
        path: api.stopDeliverPath(trip.id, stop.id),
        body: {
          recipient_name: recipient.trim(),
          recipient_id_reference: reference.trim() || undefined,
          notes: notes.trim() || undefined,
          latitude: place?.latitude ?? null,
          longitude: place?.longitude ?? null,
          accuracy_m: place?.accuracy_m ?? null,
          // Text, not a file: the outbox keeps one kind of body (lead: either is accepted).
          photo_base64: photo ?? undefined,
          happened_at: new Date().toISOString(),
        },
        label: `${title} · ${t('driver.stopStates.delivered')}`,
        key: deliverKey.current,
      });
      if (!result.queued) await queryClient.invalidateQueries({ predicate: q => q.queryKey.includes('trip') || q.queryKey.includes('trips') });
      setSaved({ title: t('driver.stopStates.delivered'), ...result });
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  async function fail() {
    if (!stop || !trip) return;
    setMissing({ reason: !reason.trim() });
    if (!reason.trim()) return;
    setBusy(true);
    setError(undefined);
    try {
      const result = await saveGateWrite({ online, queue, write: api.gateWrite }, {
        kind: 'stop_problem',
        path: api.stopFailPath(trip.id, stop.id),
        body: { reason: reason.trim(), happened_at: new Date().toISOString() },
        label: `${title} · ${t('driver.stopStates.failed')}`,
        key: failKey.current,
      });
      if (!result.queued) await queryClient.invalidateQueries({ predicate: q => q.queryKey.includes('trip') || q.queryKey.includes('trips') });
      setFailing(false);
      setSaved({ title: t('driver.stopStates.failed'), ...result });
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  const problem = error && !fieldError(error, 'recipient_name') && !fieldError(error, 'reason') ? errorText(t, error) : undefined;

  return (
    <Screen
      gap={12}
      header={<Header back={trip.name} title={title} subtitle={stop.shipment?.destination ?? undefined} />}
      footer={open ? (
        <>
          {!online ? <Notice tone="waiting" message={t('gate.offlineOk')} /> : null}
          {problem && !failing ? <Notice tone="problem" message={problem} /> : null}
          {stop.actions.deliver ? <Button label={t('driver.deliver')} icon="checkmark" onPress={deliver} loading={busy && !failing} /> : null}
          {stop.actions.fail ? (
            <Button label={t('driver.fail')} icon="close-circle-outline" variant="plain"
              onPress={() => { failKey.current = newKey(); setReason(''); setMissing({}); setError(undefined); setFailing(true); }} />
          ) : null}
        </>
      ) : undefined}>
      <Badge label={sent ? t('driver.waiting') : t(`driver.stopStates.${outcome}`)} tone={sent ? 'waiting' : stopOutcomeTone(outcome)} />
      {startWaiting && !open && !sent ? <Notice tone="sand" message={t('driver.startSending')} /> : null}
      {stop.instructions ? <Notice tone="sand" icon="information-circle-outline" message={stop.instructions} /> : null}
      <List>
        {stop.shipment ? <ListRow title={stop.shipment.name} subtitle={stop.shipment.customer ?? undefined} icon="cube-outline" /> : null}
        {stop.contact_name ? <ListRow title={t('driver.contact', { name: stop.contact_name })} icon="person-outline" /> : null}
        {stop.planned_arrival_at ? <ListRow title={t('driver.plannedAt', { time: formatTime(stop.planned_arrival_at, lang) })} icon="time-outline" /> : null}
      </List>
      {stop.contact_phone ? <Button label={t('driver.call', { phone: stop.contact_phone })} icon="call-outline" variant="quiet" onPress={() => Linking.openURL(`tel:${stop.contact_phone!.replace(/\s/g, '')}`)} /> : null}
      {open && stop.actions.deliver ? (
        <>
          <TextField
            label={t('driver.recipient')}
            value={recipient}
            onChangeText={text => { setRecipient(text); setMissing({ ...missing, recipient: false }); }}
            autoCapitalize="words"
            maxLength={255}
            error={missing.recipient ? t('driver.recipientMissing') : fieldError(error, 'recipient_name')}
          />
          <TextField label={t('driver.reference')} value={reference} onChangeText={setReference} maxLength={100} hint={t('driver.referenceHint')}
            error={fieldError(error, 'recipient_id_reference')} />
          <Text size={15} weight={600}>{t('driver.photo')}</Text>
          {photo ? (
            <>
              <Image source={{ uri: `data:image/jpeg;base64,${photo}` }} style={styles.image} accessibilityIgnoresInvertColors />
              <Button label={t('driver.removePhoto')} variant="quiet" onPress={() => setPhoto(null)} />
            </>
          ) : (
            <Button label={t('driver.addPhoto')} icon="camera-outline" variant="plain" onPress={async () => { const taken = await takePhoto(); if (taken) setPhoto(taken); }} />
          )}
          {fieldError(error, 'photo_base64') ? <Notice tone="problem" message={fieldError(error, 'photo_base64')!} /> : null}
          <TextField label={t('driver.notes')} value={notes} onChangeText={setNotes} multiline maxLength={2000} />
          <Notice tone="sand" icon="location-outline" message={t('driver.location')} />
        </>
      ) : null}

      <ConfirmSheet
        visible={failing}
        onClose={() => setFailing(false)}
        title={t('driver.failTitle')}
        subtitle={title}
        label={t('driver.fail')}
        icon="close-circle-outline"
        onConfirm={fail}
        busy={busy}
        problem={failing ? problem : undefined}>
        <TextField
          label={t('driver.reason')}
          value={reason}
          onChangeText={text => { setReason(text); setMissing({ ...missing, reason: false }); }}
          multiline
          maxLength={2000}
          error={missing.reason ? t('driver.reasonMissing') : fieldError(error, 'reason')}
        />
      </ConfirmSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  image: { width: 160, height: 160, borderRadius: 8 },
});
