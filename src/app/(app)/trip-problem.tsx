import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { GateSaved } from '@/components/gate-saved';
import { Header } from '@/components/header';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { PickerField } from '@/components/sheet';
import { TextField } from '@/components/text-field';
import { PROBLEM_KINDS } from '@/lib/api';
import { errorText, fieldError } from '@/lib/errors';
import { saveGateWrite } from '@/lib/gate';
import { useApp } from '@/state/app';

// A problem on the road (plan M3; lead's contract, v1.25.19): what kind and
// what happened. It lands as a note on the trip for the office and changes
// no stop; "not delivered" is said on the stop itself. It may wait on the
// phone (protected decision "Offline writes", driver writes unparked 2026-12-22).
export default function TripProblem() {
  const { t } = useTranslation();
  const { api, queue, online, newKey } = useApp();
  const params = useLocalSearchParams<{ trip: string; name: string }>();
  const tripId = Number(params.trip);
  const [kind, setKind] = useState<string>();
  const [description, setDescription] = useState('');
  const [open, setOpen] = useState(false);
  const [missing, setMissing] = useState<{ kind?: boolean; description?: boolean }>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [saved, setSaved] = useState<{ queued: boolean; warnings: string[] }>();
  const key = useRef(newKey());

  if (saved) return <GateSaved title={t('driver.problemSaved')} {...saved} />;

  async function save() {
    const gaps = { kind: !kind, description: !description.trim() };
    setMissing(gaps);
    if (gaps.kind || gaps.description) return;
    setBusy(true);
    setError(undefined);
    try {
      const result = await saveGateWrite({ online, queue, write: api.gateWrite }, {
        kind: 'stop_problem',
        path: api.tripProblemPath(tripId),
        body: { kind, description: description.trim(), captured_at: new Date().toISOString() },
        label: `${params.name ?? ''} · ${t(`driver.problemKinds.${kind}`)}`,
        key: key.current,
      });
      setSaved(result);
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  const problem = error && !fieldError(error, 'kind') && !fieldError(error, 'description') ? errorText(t, error) : undefined;

  return (
    <Screen
      gap={16}
      header={<Header back={params.name || t('driver.title')} title={t('driver.problem')} subtitle={params.name || undefined} />}
      footer={
        <>
          {!online ? <Notice tone="waiting" message={t('gate.offlineOk')} /> : null}
          {problem ? <Notice tone="problem" message={problem} /> : null}
          <Button label={t('driver.problemSend')} icon="checkmark" onPress={save} loading={busy} />
        </>
      }>
      <PickerField label={t('driver.problemKind')} icon="alert-circle-outline" placeholder={t('booking.choose')}
        options={PROBLEM_KINDS.map(value => ({ value, label: t(`driver.problemKinds.${value}`) }))}
        value={kind} onChange={value => { setKind(value); setMissing({ ...missing, kind: false }); }}
        open={open} setOpen={setOpen}
        error={missing.kind ? t('driver.problemKindMissing') : fieldError(error, 'kind')} />
      <TextField label={t('driver.reason')} value={description} multiline maxLength={2000}
        onChangeText={text => { setDescription(text); setMissing({ ...missing, description: false }); }}
        error={missing.description ? t('driver.reasonMissing') : fieldError(error, 'description')} />
      <Notice tone="sand" message={t('driver.problemNote')} />
    </Screen>
  );
}
