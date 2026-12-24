import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { GateSaved } from '@/components/gate-saved';
import { Header } from '@/components/header';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { FUEL_TYPES } from '@/lib/api';
import { numberValue, takePhoto } from '@/lib/driver';
import { errorText, fieldError } from '@/lib/errors';
import { saveGateWrite } from '@/lib/gate';
import { useApp } from '@/state/app';

type FuelType = (typeof FUEL_TYPES)[number];
const FIELDS = ['litres', 'amount', 'odometer', 'fuel_type', 'station', 'notes', 'receipt_base64'];

// Fuel for the trip's own vehicle (plan M3; lead's contract, v1.25.19):
// litres, what it cost, the odometer, the fuel, and a photo of the receipt.
// A fuel entry is the fleet's record, not a payment; it may wait on the
// phone (protected decision "Offline writes", driver writes unparked
// 2026-12-22). The server refuses an odometer below the vehicle's highest.
export default function Fuel() {
  const { t } = useTranslation();
  const { api, queue, online, newKey } = useApp();
  const params = useLocalSearchParams<{ trip: string; registration: string }>();
  const tripId = Number(params.trip);
  const [litres, setLitres] = useState('');
  const [amount, setAmount] = useState('');
  const [reading, setReading] = useState('');
  const [fuelType, setFuelType] = useState<FuelType>('diesel');
  const [station, setStation] = useState('');
  const [receipt, setReceipt] = useState<string | null>(null);
  const [missing, setMissing] = useState<{ litres?: boolean; amount?: boolean; odometer?: boolean }>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [saved, setSaved] = useState<{ queued: boolean; warnings: string[] }>();
  const key = useRef(newKey());

  if (saved) return <GateSaved title={t('driver.fuelTitle')} {...saved} />;

  async function save() {
    const values = { litres: numberValue(litres), amount: numberValue(amount), odometer: numberValue(reading) };
    const gaps = { litres: !(Number(values.litres) > 0), amount: values.amount === null, odometer: values.odometer === null };
    setMissing(gaps);
    if (gaps.litres || gaps.amount || gaps.odometer) return;
    setBusy(true);
    setError(undefined);
    try {
      const result = await saveGateWrite({ online, queue, write: api.gateWrite }, {
        kind: 'fuel_entry',
        path: api.tripFuelPath(tripId),
        body: { ...values, fuel_type: fuelType, station: station.trim() || undefined, receipt_base64: receipt ?? undefined, happened_at: new Date().toISOString() },
        label: `${params.registration ?? ''} · ${values.litres} l`,
        key: key.current,
      });
      setSaved(result);
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  const problem = error && !FIELDS.some(field => fieldError(error, field)) ? errorText(t, error) : undefined;

  return (
    <Screen
      gap={16}
      header={<Header back={t('driver.title')} title={t('driver.fuelTitle')} subtitle={params.registration || undefined} />}
      footer={
        <>
          {!online ? <Notice tone="waiting" message={t('gate.offlineOk')} /> : null}
          {problem ? <Notice tone="problem" message={problem} /> : null}
          <Button label={t('gate.money.save')} icon="checkmark" onPress={save} loading={busy} />
        </>
      }>
      <Segmented
        label={t('driver.fuelType')}
        options={FUEL_TYPES.map(value => ({ value, label: t(`driver.fuelTypes.${value}`), tone: 'neutral' as const }))}
        value={fuelType}
        onChange={value => setFuelType(value as FuelType)}
      />
      <TextField label={t('driver.litres')} value={litres} onChangeText={text => { setLitres(text); setMissing({ ...missing, litres: false }); }}
        keyboardType="decimal-pad" big suffix="l" error={missing.litres ? t('driver.litresMissing') : fieldError(error, 'litres')} />
      <TextField label={t('driver.amount')} value={amount} onChangeText={text => { setAmount(text); setMissing({ ...missing, amount: false }); }}
        keyboardType="decimal-pad" error={missing.amount ? t('driver.amountMissing') : fieldError(error, 'amount')} />
      <TextField label={t('driver.odometer')} value={reading} onChangeText={text => { setReading(text); setMissing({ ...missing, odometer: false }); }}
        keyboardType="decimal-pad" suffix="km" hint={t('driver.odometerHint')} error={missing.odometer ? t('driver.odometerMissing') : fieldError(error, 'odometer')} />
      <TextField label={t('driver.station')} value={station} onChangeText={setStation} maxLength={255} error={fieldError(error, 'station')} />
      <Text size={15} weight={600}>{t('driver.receipt')}</Text>
      {receipt ? <Image source={{ uri: `data:image/jpeg;base64,${receipt}` }} style={styles.image} accessibilityIgnoresInvertColors /> : null}
      <Button label={t('driver.receiptTake')} icon="camera-outline" variant="plain" onPress={async () => { const photo = await takePhoto(); if (photo) setReceipt(photo); }} />
      {fieldError(error, 'receipt_base64') ? <Notice tone="problem" message={fieldError(error, 'receipt_base64')!} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  image: { width: 160, height: 200, borderRadius: 8 },
});
