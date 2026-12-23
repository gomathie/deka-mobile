import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, View } from 'react-native';

import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Hint } from '@/components/card';
import { Header } from '@/components/header';
import { List, ListRow } from '@/components/list';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { ConfirmSheet, PickerField } from '@/components/sheet';
import { ErrorView, LoadingView } from '@/components/state-views';
import { TextField } from '@/components/text-field';
import type { Booking, BookingAction } from '@/lib/api';
import { bookingTone, handoverForm, readingValue, takeUploadPhoto, windowTime, type Photo } from '@/lib/booking';
import { errorText, fieldError } from '@/lib/errors';
import { formatDay, formatQuantity, formatTime } from '@/lib/format';
import { useApp, useServerQuery } from '@/state/app';

const FUEL = ['0', '25', '50', '75', '100'] as const;
type Fuel = (typeof FUEL)[number];
const MAX_PHOTOS = 4;
/** The picker's choice for "no driver": sent as null. */
const NO_DRIVER = 'none';

// One booking (lead's fleet contract, 2026-12-22). The buttons are the
// server's `actions`, never worked out here: the server decides who may
// cancel, approve, refuse, reschedule, pick up or return. Every write is
// online only and carries an Idempotency-Key, so a second tap or a retry
// after a lost answer returns the first result.
export default function BookingScreen() {
  const { t, i18n } = useTranslation();
  const { api, online, newKey } = useApp();
  const queryClient = useQueryClient();
  const lang = i18n.language;
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const query = useServerQuery(['booking', id], () => api.booking(id), { enabled: id > 0 });
  const booking = query.data?.data.data;
  const [asking, setAsking] = useState<BookingAction>();
  const [note, setNote] = useState('');
  const [reading, setReading] = useState('');
  const [fuel, setFuel] = useState<Fuel>();
  const [damage, setDamage] = useState<'no' | 'yes'>('no');
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [vehicle, setVehicle] = useState<string>();
  const [picking, setPicking] = useState(false);
  const [driver, setDriver] = useState<string>();
  const [pickingDriver, setPickingDriver] = useState(false);
  const [day, setDay] = useState<'0' | '1' | '2'>('0');
  const [from, setFrom] = useState('');
  const [until, setUntil] = useState('');
  const [missing, setMissing] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const key = useRef(newKey());
  const free = useServerQuery(['booking-free', booking?.starts_at ?? '', booking?.ends_at ?? '', String(booking?.id ?? '')], () => api.freeVehicles(booking!.starts_at, booking!.ends_at, booking!.id), {
    enabled: asking === 'approve' && booking !== undefined && online,
  });

  // A driver is named only on a booking that needs one (lead, v1.25.20); the server checks again.
  const drivers = useServerQuery(['booking-drivers', booking?.starts_at ?? '', booking?.ends_at ?? '', String(booking?.id ?? '')], () => api.freeDrivers(booking!.starts_at, booking!.ends_at, booking!.id), {
    enabled: (asking === 'approve' || asking === 'driver') && booking?.needs_driver === true && online,
  });

  if (query.isPending) return <Screen header={<Header back={t('booking.title')} />}><LoadingView /></Screen>;
  if (query.error || !booking) return <Screen header={<Header back={t('booking.title')} />}><ErrorView error={query.error} onRetry={() => query.refetch()} /></Screen>;

  function ask(action: BookingAction) {
    key.current = newKey();
    setNote('');
    setReading('');
    setFuel(undefined);
    setDamage('no');
    setPhotos([]);
    setVehicle(undefined);
    // Changing the driver starts from the one named now.
    setDriver(action === 'driver' && booking?.driver ? String(booking.driver.id) : undefined);
    setFrom('');
    setUntil('');
    setMissing({});
    setError(undefined);
    setAsking(action);
  }

  /** The body of the action being asked, or null when the form is not filled in. */
  function bodyOf(action: BookingAction, b: Booking): unknown {
    if (action === 'cancel') return { reason: note.trim() || undefined };
    if (action === 'refuse') {
      setMissing({ note: note.trim() === '' });
      return note.trim() ? { reason: note.trim() } : null;
    }
    if (action === 'approve') {
      const chosen = vehicle ? Number(vehicle) : b.vehicle?.id;
      setMissing({ vehicle: !chosen });
      return chosen ? { vehicle_id: chosen, driver_id: b.needs_driver && driver ? Number(driver) : undefined, note: note.trim() || undefined } : null;
    }
    // A manager changes or clears the driver (lead, v1.25.21): null clears it.
    if (action === 'driver') return { driver_id: driver && driver !== NO_DRIVER ? Number(driver) : null };
    if (action === 'reschedule') {
      const startsAt = windowTime(Number(day), from);
      const endsAt = windowTime(Number(day), until);
      const gaps = { from: !startsAt, until: !endsAt || !startsAt || endsAt <= startsAt };
      setMissing(gaps);
      return gaps.from || gaps.until ? null : { starts_at: startsAt, ends_at: endsAt };
    }
    // Pick-up and return: multipart, because the photos go as files.
    const odometer = readingValue(reading);
    const damaged = action === 'check-in' && damage === 'yes';
    const gaps = { odometer: !odometer, fuel: fuel === undefined, note: damaged && note.trim() === '' };
    setMissing(gaps);
    if (gaps.odometer || gaps.fuel || gaps.note) return null;
    return handoverForm({
      odometer: odometer!,
      fuel,
      damage: action === 'check-in' ? (damaged ? '1' : '0') : undefined,
      note: action === 'check-in' && note.trim() ? note.trim() : undefined,
    }, photos);
  }

  async function save() {
    if (!asking || !booking) return;
    const body = bodyOf(asking, booking);
    if (body === null) return;
    setBusy(true);
    setError(undefined);
    try {
      await api.bookingAction(booking.id, asking, body, key.current);
      await queryClient.invalidateQueries({ predicate: q => q.queryKey.includes('booking') || q.queryKey.includes('bookings') });
      setAsking(undefined);
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  const fields = ['reason', 'note', 'vehicle_id', 'driver_id', 'starts_at', 'ends_at', 'odometer', 'fuel', 'photos'];
  const problem = error && !fields.some(name => fieldError(error, name)) ? errorText(t, error) : undefined;
  const a = booking.actions;
  // The server sends no action for the driver; a manager who may move the booking
  // (reschedule) may change its driver while it needs one. The server decides again.
  const changeDriver = a.reschedule && booking.needs_driver && booking.state !== 'requested';
  const when = t('booking.window', { from: `${formatDay(booking.starts_at, lang)} ${formatTime(booking.starts_at, lang)}`, until: `${formatDay(booking.ends_at, lang)} ${formatTime(booking.ends_at, lang)}` });
  const title = booking.vehicle ? booking.vehicle.name : booking.vehicle_type ? t('booking.anyOfType', { type: booking.vehicle_type.name }) : t('booking.title');
  const handover = asking === 'check-out' || asking === 'check-in';
  const sheet = asking ? {
    cancel: { title: t('booking.cancelTitle'), label: t('booking.cancel'), icon: 'close-circle-outline' as const, danger: true },
    approve: { title: t('booking.approveTitle'), label: t('booking.approve'), icon: 'checkmark-circle-outline' as const, danger: false },
    refuse: { title: t('booking.refuseTitle'), label: t('booking.refuse'), icon: 'close-circle-outline' as const, danger: true },
    driver: { title: t('booking.driverTitle'), label: t('booking.driverSave'), icon: 'person-outline' as const, danger: false },
    reschedule: { title: t('booking.rescheduleTitle'), label: t('booking.reschedule'), icon: 'calendar-outline' as const, danger: false },
    'check-out': { title: t('booking.checkOutTitle'), label: t('booking.checkOut'), icon: 'key-outline' as const, danger: false },
    'check-in': { title: t('booking.checkInTitle'), label: t('booking.checkIn'), icon: 'return-down-back-outline' as const, danger: false },
  }[asking] : undefined;

  return (
    <Screen
      gap={12}
      onRefresh={() => query.refetch()}
      refreshing={query.isRefetching}
      header={<Header back={t('booking.title')} title={title} subtitle={booking.vehicle?.registration ?? undefined} />}
      footer={
        <>
          {!online && Object.values(a).some(Boolean) ? <Notice tone="waiting" message={t('booking.offline')} /> : null}
          {a.check_out ? <Button label={t('booking.checkOut')} icon="key-outline" onPress={() => ask('check-out')} disabled={!online} /> : null}
          {a.check_in ? <Button label={t('booking.checkIn')} icon="return-down-back-outline" onPress={() => ask('check-in')} disabled={!online} /> : null}
          {a.approve ? <Button label={t('booking.approve')} icon="checkmark-circle-outline" onPress={() => ask('approve')} disabled={!online} /> : null}
          {a.refuse ? <Button label={t('booking.refuse')} icon="close-circle-outline" variant="plain" onPress={() => ask('refuse')} disabled={!online} /> : null}
          {changeDriver ? <Button label={t('booking.changeDriver')} icon="person-outline" variant="plain" onPress={() => ask('driver')} disabled={!online} /> : null}
          {a.reschedule ? <Button label={t('booking.reschedule')} icon="calendar-outline" variant="plain" onPress={() => ask('reschedule')} disabled={!online} /> : null}
          {a.cancel ? <Button label={t('booking.cancel')} icon="close-circle-outline" variant="quiet" onPress={() => ask('cancel')} disabled={!online} /> : null}
        </>
      }>
      <Badge label={booking.state_label} tone={bookingTone(booking.state)} />
      <List>
        <ListRow icon="time-outline" title={when} />
        <ListRow icon="briefcase-outline" title={booking.purpose.label} subtitle={booking.reason} />
        {booking.destination ? <ListRow icon="location-outline" title={booking.destination} /> : null}
        {booking.passengers ? <ListRow icon="people-outline" title={t('booking.passengersCount', { n: booking.passengers })} /> : null}
        {booking.needs_driver ? <ListRow icon="person-outline" title={booking.driver ? t('booking.driverNamed', { name: booking.driver.name }) : t('booking.withDriver')} /> : null}
        <ListRow icon="person-circle-outline" title={t('booking.askedBy', { name: booking.requester.name })} />
        {booking.decided_at ? (
          <ListRow icon="checkmark-done-outline" title={t('booking.decidedOn', { day: formatDay(booking.decided_at, lang) })} subtitle={booking.decision_note ?? undefined} />
        ) : null}
        {booking.checked_out_at ? (
          <ListRow icon="key-outline" title={t('booking.pickedUp', { time: formatTime(booking.checked_out_at, lang), km: formatQuantity(booking.odometer_out, lang), fuel: booking.fuel_out ?? 0 })} />
        ) : null}
        {booking.checked_in_at ? (
          <ListRow icon="return-down-back-outline" title={t('booking.returned', { time: formatTime(booking.checked_in_at, lang), km: formatQuantity(booking.odometer_in, lang), fuel: booking.fuel_in ?? 0 })}
            subtitle={booking.damage_reported ? `${t('booking.damageReported')}${booking.return_note ? ` · ${booking.return_note}` : ''}` : booking.return_note ?? undefined} />
        ) : null}
      </List>
      {query.data?.fromCache ? <Hint>{t('common.savedCopy', { time: formatTime(query.data.savedAt, lang) })}</Hint> : null}

      <ConfirmSheet
        visible={asking !== undefined}
        onClose={() => setAsking(undefined)}
        title={sheet?.title ?? ''}
        subtitle={when}
        label={sheet?.label ?? ''}
        icon={sheet?.icon}
        danger={sheet?.danger}
        onConfirm={save}
        busy={busy}
        problem={problem}>
        {asking === 'approve' ? (
          <PickerField label={t('booking.vehicle')} icon="car-outline" placeholder={booking.vehicle ? `${booking.vehicle.name} · ${booking.vehicle.registration}` : t('booking.choose')}
            options={(free.data?.data.data ?? []).map(v => ({ value: String(v.id), label: `${v.name} · ${v.registration}` }))}
            value={vehicle} onChange={value => { setVehicle(value); setMissing({}); }} open={picking} setOpen={setPicking}
            error={missing.vehicle ? t('booking.vehicleMissing') : fieldError(error, 'vehicle_id')} />
        ) : null}
        {(asking === 'approve' || asking === 'driver') && booking.needs_driver ? (
          <PickerField label={t('booking.driver')} icon="person-outline" placeholder={booking.driver && asking === 'driver' ? booking.driver.name : t('booking.driverNone')}
            options={[
              ...(asking === 'driver' && booking.driver ? [{ value: NO_DRIVER, label: t('booking.driverClear') }, { value: String(booking.driver.id), label: booking.driver.name }] : []),
              ...(drivers.data?.data.data ?? []).filter(d => d.id !== booking.driver?.id).map(d => ({ value: String(d.id), label: d.name })),
            ]}
            value={driver} onChange={setDriver} open={pickingDriver} setOpen={setPickingDriver}
            error={fieldError(error, 'driver_id')} />
        ) : null}
        {asking === 'reschedule' ? (
          <>
            <Segmented label={t('booking.day')} value={day} onChange={setDay}
              options={[{ value: '0', label: t('booking.today'), tone: 'neutral' }, { value: '1', label: t('booking.tomorrow'), tone: 'neutral' }, { value: '2', label: t('booking.dayAfter'), tone: 'neutral' }]} />
            <TextField label={t('booking.from')} value={from} onChangeText={setFrom} placeholder="08:00" keyboardType="numbers-and-punctuation"
              error={missing.from ? t('booking.timeMissing') : fieldError(error, 'starts_at')} />
            <TextField label={t('booking.until')} value={until} onChangeText={setUntil} placeholder="12:00" keyboardType="numbers-and-punctuation"
              error={missing.until ? t('booking.untilMissing') : fieldError(error, 'ends_at')} />
          </>
        ) : null}
        {handover ? (
          <>
            <TextField label={t('driver.odometer')} value={reading} onChangeText={text => { setReading(text); setMissing({ ...missing, odometer: false }); }}
              keyboardType="decimal-pad" big suffix="km" error={missing.odometer ? t('driver.odometerMissing') : fieldError(error, 'odometer')} />
            <Segmented label={t('booking.fuel')} value={fuel} onChange={value => { setFuel(value); setMissing({ ...missing, fuel: false }); }}
              options={FUEL.map(level => ({ value: level, label: `${level}%`, tone: 'neutral' as const }))} />
            {missing.fuel || fieldError(error, 'fuel') ? <Hint danger>{missing.fuel ? t('booking.fuelMissing') : fieldError(error, 'fuel')!}</Hint> : null}
            {asking === 'check-in' ? (
              <Segmented label={t('booking.damage')} value={damage} onChange={setDamage}
                options={[{ value: 'no', label: t('booking.noDamage'), tone: 'good' }, { value: 'yes', label: t('booking.damaged'), tone: 'problem' }]} />
            ) : null}
            {photos.length ? (
              <View style={styles.photos}>
                {photos.map(photo => <Image key={photo.uri} source={{ uri: photo.uri }} style={styles.photo} accessibilityIgnoresInvertColors />)}
              </View>
            ) : null}
            {photos.length < MAX_PHOTOS ? (
              <Button label={t('booking.photo', { have: photos.length, max: MAX_PHOTOS })} icon="camera-outline" variant="plain" small
                onPress={async () => { const photo = await takeUploadPhoto(); if (photo) setPhotos([...photos, photo]); }} />
            ) : null}
            {fieldError(error, 'photos') ? <Hint danger>{fieldError(error, 'photos')!}</Hint> : null}
          </>
        ) : null}
        {asking === 'cancel' || asking === 'refuse' || asking === 'approve' || asking === 'check-in' ? (
          <TextField
            label={asking === 'refuse' ? t('booking.refuseReason') : asking === 'check-in' ? (damage === 'yes' ? t('booking.damageNote') : t('booking.returnNote')) : asking === 'approve' ? t('booking.approveNote') : t('booking.cancelReason')}
            value={note}
            onChangeText={text => { setNote(text); setMissing({ ...missing, note: false }); }}
            multiline
            error={missing.note ? (asking === 'refuse' ? t('booking.refuseMissing') : t('booking.damageMissing')) : fieldError(error, asking === 'refuse' || asking === 'cancel' ? 'reason' : 'note')}
          />
        ) : null}
      </ConfirmSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  photo: { width: 72, height: 72, borderRadius: 8 },
});
