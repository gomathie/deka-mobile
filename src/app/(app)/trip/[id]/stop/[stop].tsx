import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Linking, StyleSheet, View } from 'react-native';

import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { GateSaved } from '@/components/gate-saved';
import { Header } from '@/components/header';
import { List, ListRow } from '@/components/list';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { ConfirmSheet } from '@/components/sheet';
import { ErrorView, LoadingView } from '@/components/state-views';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { readPlace, stopStateTone, takePhoto, waitingFor } from '@/lib/driver';
import { errorText, fieldError } from '@/lib/errors';
import { formatQuantity } from '@/lib/format';
import { saveGateWrite } from '@/lib/gate';
import { useApp, useServerQuery } from '@/state/app';

type ProblemType = 'failed' | 'damage' | 'delay';
const MAX_PHOTOS = 5;

// One stop (plan M3): proof of delivery (who received it, up to five photos,
// where the phone was, a note) or a problem report. Both may wait on the
// phone with the time they happened (protected decision "Offline writes",
// driver writes unparked 2026-12-22). Only a trip that has started can be
// delivered: the server refuses otherwise, the phone says so first.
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
  const [photos, setPhotos] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [reporting, setReporting] = useState(false);
  const [type, setType] = useState<ProblemType>('failed');
  const [reason, setReason] = useState('');
  const [missing, setMissing] = useState<{ recipient?: boolean; reason?: boolean }>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [saved, setSaved] = useState<{ title: string; queued: boolean; warnings: string[] }>();
  const proofKey = useRef(newKey());
  const problemKey = useRef(newKey());

  if (saved) return <GateSaved {...saved} />;
  if (query.isPending) return <Screen header={<Header back={t('driver.stopsTitle')} />}><LoadingView /></Screen>;
  if (query.error || !trip || !stop) return <Screen header={<Header back={t('driver.stopsTitle')} />}><ErrorView error={query.error} onRetry={() => query.refetch()} /></Screen>;

  const started = trip.state === 'started' || Boolean(waitingFor(outbox, api.tripStartPath(trip.id), ['trip_start']));
  const proofWaiting = waitingFor(outbox, api.stopProofPath(stop.id), ['delivery_proof']);
  const open = stop.state === 'pending' && !proofWaiting;
  const title = stop.customer?.name ?? stop.address ?? '';

  async function addPhoto() {
    const photo = await takePhoto();
    if (photo) setPhotos(current => [...current, photo].slice(0, MAX_PHOTOS));
  }

  async function deliver() {
    if (!stop) return;
    setMissing({ recipient: !recipient.trim() });
    if (!recipient.trim()) return;
    setBusy(true);
    setError(undefined);
    try {
      const place = await readPlace();
      const result = await saveGateWrite({ online, queue, write: api.gateWrite }, {
        kind: 'delivery_proof',
        path: api.stopProofPath(stop.id),
        body: {
          recipient_name: recipient.trim(),
          photos,
          latitude: place?.latitude ?? null,
          longitude: place?.longitude ?? null,
          accuracy_m: place?.accuracy_m ?? null,
          // The time it happened, from the phone: a delivery sent later keeps its own time.
          captured_at: new Date().toISOString(),
          notes: notes.trim() || undefined,
        },
        label: `${title} · ${t('driver.stopStates.delivered')}`,
        key: proofKey.current,
      });
      if (!result.queued) await queryClient.invalidateQueries({ predicate: q => q.queryKey.includes('trip') || q.queryKey.includes('trips') });
      setSaved({ title: t('driver.stopStates.delivered'), ...result });
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  async function report() {
    if (!stop) return;
    setMissing({ reason: !reason.trim() });
    if (!reason.trim()) return;
    setBusy(true);
    setError(undefined);
    try {
      const result = await saveGateWrite({ online, queue, write: api.gateWrite }, {
        kind: 'stop_problem',
        path: api.stopProblemPath(stop.id),
        body: { type, reason: reason.trim(), occurred_at: new Date().toISOString() },
        label: `${title} · ${t(`driver.problemTypes.${type}`)}`,
        key: problemKey.current,
      });
      if (!result.queued) await queryClient.invalidateQueries({ predicate: q => q.queryKey.includes('trip') || q.queryKey.includes('trips') });
      setReporting(false);
      setSaved({ title: t('driver.problem'), ...result });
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
      header={<Header back={trip.name} title={title} subtitle={stop.customer ? stop.address ?? undefined : undefined} />}
      footer={open && started ? (
        <>
          {!online ? <Notice tone="waiting" message={t('gate.offlineOk')} /> : null}
          {problem && !reporting ? <Notice tone="problem" message={problem} /> : null}
          <Button label={t('driver.deliver')} icon="checkmark" onPress={deliver} loading={busy && !reporting} />
          <Button label={t('driver.problem')} icon="alert-circle-outline" variant="plain" onPress={() => { problemKey.current = newKey(); setReason(''); setMissing({}); setError(undefined); setReporting(true); }} />
        </>
      ) : undefined}>
      <Badge label={proofWaiting && stop.state === 'pending' ? t('driver.waiting') : t(`driver.stopStates.${stop.state}`)} tone={proofWaiting && stop.state === 'pending' ? 'waiting' : stopStateTone(stop.state)} />
      {!started && open ? <Notice tone="sand" message={t('driver.startFirst')} /> : null}
      {stop.problem ? <Notice tone="problem" message={`${t(`driver.problemTypes.${stop.problem.type}`)}: ${stop.problem.reason}`} /> : null}
      {stop.notes ? <Notice tone="sand" icon="information-circle-outline" message={stop.notes} /> : null}
      {stop.phone ? <Button label={t('driver.call', { phone: stop.phone })} icon="call-outline" variant="quiet" onPress={() => Linking.openURL(`tel:${stop.phone!.replace(/\s/g, '')}`)} /> : null}
      <Text size={17} weight={600} accessibilityRole="header">{t('driver.items')}</Text>
      <List>
        {stop.items.map(item => (
          <ListRow key={item.product.id} title={item.product.name} value={`${formatQuantity(item.quantity, lang)} ${item.uom ?? ''}`.trim()} />
        ))}
      </List>
      {open && started ? (
        <>
          <TextField
            label={t('driver.recipient')}
            value={recipient}
            onChangeText={text => { setRecipient(text); setMissing({ ...missing, recipient: false }); }}
            autoCapitalize="words"
            error={missing.recipient ? t('driver.recipientMissing') : fieldError(error, 'recipient_name')}
          />
          <Text size={15} weight={600}>{t('driver.photos', { n: photos.length })}</Text>
          {photos.length ? (
            <View style={styles.photos}>
              {photos.map((photo, index) => (
                <View key={index} style={styles.photo}>
                  <Image source={{ uri: `data:image/jpeg;base64,${photo}` }} style={styles.image} accessibilityIgnoresInvertColors />
                  <Button label={t('driver.removePhoto', { n: index + 1 })} variant="quiet" onPress={() => setPhotos(current => current.filter((_, i) => i !== index))} />
                </View>
              ))}
            </View>
          ) : null}
          {photos.length < MAX_PHOTOS ? <Button label={t('driver.addPhoto')} icon="camera-outline" variant="plain" onPress={addPhoto} /> : null}
          <TextField label={t('driver.notes')} value={notes} onChangeText={setNotes} multiline maxLength={1000} />
          <Notice tone="sand" icon="location-outline" message={t('driver.location')} />
        </>
      ) : null}

      <ConfirmSheet
        visible={reporting}
        onClose={() => setReporting(false)}
        title={t('driver.problemTitle')}
        subtitle={title}
        label={t('driver.problem')}
        icon="alert-circle-outline"
        onConfirm={report}
        busy={busy}
        problem={reporting ? problem : undefined}>
        <Segmented
          label={t('driver.problemTitle')}
          options={(['failed', 'damage', 'delay'] as const).map(value => ({ value, label: t(`driver.problemTypes.${value}`), tone: 'neutral' as const }))}
          value={type}
          onChange={value => setType(value as ProblemType)}
        />
        <Notice tone="sand" message={t('driver.problemNote')} />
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
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  photo: { width: 96, gap: 4 },
  image: { width: 96, height: 96, borderRadius: 8 },
});
