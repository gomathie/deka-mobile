import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { GateSaved } from '@/components/gate-saved';
import { Header } from '@/components/header';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { odometerValue, takePhoto } from '@/lib/driver';
import { errorText, fieldError } from '@/lib/errors';
import { saveGateWrite } from '@/lib/gate';
import { useApp } from '@/state/app';

// Fuel for the trip's vehicle (plan M3): litres, the odometer and a photo of
// the receipt. A fuel entry is a record, not a payment; it may wait on the
// phone with the time it happened (protected decision "Offline writes",
// driver writes unparked 2026-12-22).
export default function Fuel() {
  const { t } = useTranslation();
  const { api, queue, online, newKey } = useApp();
  const params = useLocalSearchParams<{ vehicle: string; registration: string }>();
  const vehicleId = Number(params.vehicle);
  const [litres, setLitres] = useState('');
  const [reading, setReading] = useState('');
  const [receipt, setReceipt] = useState<string | null>(null);
  const [missing, setMissing] = useState<{ litres?: boolean; odometer?: boolean }>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [saved, setSaved] = useState<{ queued: boolean; warnings: string[] }>();
  const key = useRef(newKey());

  if (saved) return <GateSaved title={t('driver.fuelTitle')} {...saved} />;

  async function save() {
    const quantity = litres.replace(/\s/g, '').replace(',', '.');
    const odometer = odometerValue(reading);
    const gaps = { litres: !(Number(quantity) > 0), odometer: !odometer };
    setMissing(gaps);
    if (gaps.litres || gaps.odometer) return;
    setBusy(true);
    setError(undefined);
    try {
      const result = await saveGateWrite({ online, queue, write: api.gateWrite }, {
        kind: 'fuel_entry',
        path: api.fuelPath,
        body: { vehicle_id: vehicleId, quantity, odometer, receipt_photo: receipt ?? undefined, captured_at: new Date().toISOString() },
        label: `${params.registration ?? ''} · ${quantity} l`,
        key: key.current,
      });
      setSaved(result);
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  const problem = error && !fieldError(error, 'quantity') && !fieldError(error, 'odometer') ? errorText(t, error) : undefined;

  return (
    <Screen
      gap={16}
      header={<Header back={t('driver.title')} title={t('driver.fuelTitle')} subtitle={params.registration} />}
      footer={
        <>
          {!online ? <Notice tone="waiting" message={t('gate.offlineOk')} /> : null}
          {problem ? <Notice tone="problem" message={problem} /> : null}
          <Button label={t('gate.money.save')} icon="checkmark" onPress={save} loading={busy} />
        </>
      }>
      <TextField label={t('driver.litres')} value={litres} onChangeText={text => { setLitres(text); setMissing({ ...missing, litres: false }); }}
        keyboardType="decimal-pad" big suffix="l" error={missing.litres ? t('driver.litresMissing') : fieldError(error, 'quantity')} />
      <TextField label={t('driver.odometer')} value={reading} onChangeText={text => { setReading(text); setMissing({ ...missing, odometer: false }); }}
        keyboardType="decimal-pad" suffix="km" hint={t('driver.odometerHint')} error={missing.odometer ? t('driver.odometerMissing') : fieldError(error, 'odometer')} />
      <Text size={15} weight={600}>{t('driver.receipt')}</Text>
      {receipt ? <Image source={{ uri: `data:image/jpeg;base64,${receipt}` }} style={styles.image} accessibilityIgnoresInvertColors /> : null}
      <Button label={t('driver.receiptTake')} icon="camera-outline" variant="plain" onPress={async () => { const photo = await takePhoto(); if (photo) setReceipt(photo); }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  image: { width: 160, height: 200, borderRadius: 8 },
});
