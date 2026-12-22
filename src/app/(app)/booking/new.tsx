import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Hint } from '@/components/card';
import { Header } from '@/components/header';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { PickerField } from '@/components/sheet';
import { ErrorView, LoadingView } from '@/components/state-views';
import { TextField } from '@/components/text-field';
import { windowTime } from '@/lib/booking';
import { errorText, fieldError } from '@/lib/errors';
import { useApp, useServerQuery } from '@/state/app';

type Day = '0' | '1' | '2';

// Ask for a company vehicle (lead's fleet contract, 2026-12-22). A booking
// is not field work, so it is online only (protected decision "Offline
// writes"). The server checks the window, the purpose and that the vehicle
// is free; the phone only stops a form that is plainly not filled in.
export default function NewBooking() {
  const { t } = useTranslation();
  const { api, online, newKey } = useApp();
  const queryClient = useQueryClient();
  const options = useServerQuery(['booking-options'], () => api.bookingOptions());
  const [day, setDay] = useState<Day>('0');
  const [from, setFrom] = useState('');
  const [until, setUntil] = useState('');
  const [purpose, setPurpose] = useState<string>();
  const [reason, setReason] = useState('');
  const [destination, setDestination] = useState('');
  const [passengers, setPassengers] = useState('');
  const [driver, setDriver] = useState<'yes' | 'no'>('no');
  const [vehicle, setVehicle] = useState<string>();
  const [open, setOpen] = useState<'purpose' | 'vehicle'>();
  const [missing, setMissing] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const key = useRef(newKey());

  const startsAt = windowTime(Number(day), from);
  const endsAt = windowTime(Number(day), until);
  const window = startsAt && endsAt && endsAt > startsAt ? { from: startsAt, until: endsAt } : null;
  const free = useServerQuery(['booking-free', window?.from ?? '', window?.until ?? ''], () => api.freeVehicles(window!.from, window!.until), { enabled: window !== null && online });

  if (options.isPending) return <Screen header={<Header back={t('booking.title')} />}><LoadingView /></Screen>;
  const choices = options.data?.data.data;
  if (options.error || !choices) return <Screen header={<Header back={t('booking.title')} />}><ErrorView error={options.error} onRetry={() => options.refetch()} /></Screen>;

  // A free vehicle by name, or any vehicle of a type for the manager to choose.
  const vehicleOptions = [
    ...(free.data?.data.data ?? []).map(v => ({ value: `v${v.id}`, label: `${v.name} · ${v.registration}`, note: [v.type?.name, v.seats ? t('booking.seats', { n: v.seats }) : undefined].filter(Boolean).join(' · ') })),
    ...choices.vehicle_types.map(type => ({ value: `t${type.id}`, label: t('booking.anyOfType', { type: type.name }) })),
  ];

  async function save() {
    const gaps = { from: !startsAt, until: !endsAt || !window, purpose: !purpose, reason: reason.trim() === '' };
    setMissing(gaps);
    if (Object.values(gaps).some(Boolean) || !window) return;
    setBusy(true);
    setError(undefined);
    try {
      const body = {
        starts_at: window.from,
        ends_at: window.until,
        purpose,
        reason: reason.trim(),
        destination: destination.trim() || undefined,
        passengers: Number(passengers) > 0 ? Number(passengers) : undefined,
        needs_driver: choices?.needs_driver_allowed ? driver === 'yes' : false,
        vehicle_id: vehicle?.startsWith('v') ? Number(vehicle.slice(1)) : undefined,
        vehicle_type_id: vehicle?.startsWith('t') ? Number(vehicle.slice(1)) : undefined,
      };
      const result = await api.requestBooking(body, key.current);
      await queryClient.invalidateQueries({ predicate: q => q.queryKey.includes('bookings') });
      router.replace({ pathname: '/booking/[id]', params: { id: String(result.data.id) } });
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  const fields = ['starts_at', 'ends_at', 'purpose', 'reason', 'vehicle_id'];
  const problem = error && !fields.some(name => fieldError(error, name)) ? errorText(t, error) : undefined;

  return (
    <Screen
      gap={16}
      header={<Header back={t('booking.title')} title={t('booking.new')} />}
      footer={
        <>
          {!online ? <Notice tone="waiting" message={t('booking.offline')} /> : null}
          {problem ? <Notice tone="problem" message={problem} /> : null}
          <Button label={t('booking.send')} icon="send-outline" onPress={save} loading={busy} disabled={!online} />
        </>
      }>
      <Segmented
        label={t('booking.day')}
        options={[
          { value: '0', label: t('booking.today'), tone: 'neutral' },
          { value: '1', label: t('booking.tomorrow'), tone: 'neutral' },
          { value: '2', label: t('booking.dayAfter'), tone: 'neutral' },
        ]}
        value={day}
        onChange={value => { setDay(value); setVehicle(undefined); }}
      />
      <TextField label={t('booking.from')} value={from} onChangeText={text => { setFrom(text); setVehicle(undefined); setMissing({ ...missing, from: false }); }}
        placeholder="08:00" keyboardType="numbers-and-punctuation" error={missing.from ? t('booking.timeMissing') : fieldError(error, 'starts_at')} />
      <TextField label={t('booking.until')} value={until} onChangeText={text => { setUntil(text); setVehicle(undefined); setMissing({ ...missing, until: false }); }}
        placeholder="12:00" keyboardType="numbers-and-punctuation"
        hint={choices.max_hours ? t('booking.maxHours', { n: choices.max_hours }) : undefined}
        error={missing.until ? t('booking.untilMissing') : fieldError(error, 'ends_at')} />
      <PickerField label={t('booking.purpose')} icon="briefcase-outline" placeholder={t('booking.choose')}
        options={choices.purposes} value={purpose} onChange={value => { setPurpose(value); setMissing({ ...missing, purpose: false }); }}
        open={open === 'purpose'} setOpen={o => setOpen(o ? 'purpose' : undefined)}
        error={missing.purpose ? t('booking.purposeMissing') : fieldError(error, 'purpose')} />
      <TextField label={t('booking.reason')} value={reason} onChangeText={text => { setReason(text); setMissing({ ...missing, reason: false }); }}
        multiline error={missing.reason ? t('booking.reasonMissing') : fieldError(error, 'reason')} />
      <TextField label={t('booking.destination')} value={destination} onChangeText={setDestination} />
      <TextField label={t('booking.passengers')} value={passengers} onChangeText={setPassengers} keyboardType="number-pad" />
      {choices.needs_driver_allowed ? (
        <Segmented
          label={t('booking.needsDriver')}
          options={[{ value: 'no', label: t('booking.no'), tone: 'neutral' }, { value: 'yes', label: t('booking.yes'), tone: 'neutral' }]}
          value={driver}
          onChange={setDriver}
        />
      ) : null}
      <PickerField label={t('booking.vehicle')} icon="car-outline" placeholder={window ? t('booking.choose') : t('booking.timesFirst')}
        options={vehicleOptions} value={vehicle} onChange={setVehicle}
        open={open === 'vehicle'} setOpen={o => setOpen(o && window ? 'vehicle' : undefined)}
        error={fieldError(error, 'vehicle_id')} />
      {window && free.data && free.data.data.data.length === 0 ? <Hint>{t('booking.noneFree')}</Hint> : null}
    </Screen>
  );
}
