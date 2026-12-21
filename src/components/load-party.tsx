import { useTranslation } from 'react-i18next';

import { SuggestField } from '@/components/suggest-field';
import { TextField } from '@/components/text-field';
import type { GateDriver, GateVehicle } from '@/lib/api';
import { formatDay } from '@/lib/format';
import { searchable, tidyRegistration } from '@/lib/gate';
import { useApp } from '@/state/app';

type Named = { id: number; name: string };

/** Who takes the water away: the vehicle (typed, D-GF-14) and the driver (a known person, D-GF-15). */
export type Party = {
  registration: string;
  driverName: string;
  driverId: number | null;
  phone: string;
  /** The buyer a picked driver or vehicle usually loads for; null is the walk-in customer. */
  customer: Named | null;
  vehicleOpen: boolean;
  driverOpen: boolean;
};

export const emptyParty: Party = { registration: '', driverName: '', driverId: null, phone: '', customer: null, vehicleOpen: true, driverOpen: true };

/**
 * The driver in a load body: a picked driver by id, a new one by name (and
 * phone if he gave it). The server makes a new driver inside the same write,
 * so a load replayed from the outbox makes him once (lead, 2026-12-21).
 */
export function partyBody(party: Party) {
  const name = party.driverName.trim();
  return {
    registration: party.registration.trim(),
    ...(party.driverId ? { gate_driver_id: party.driverId } : name ? { driver: { name, phone: party.phone.trim() || undefined } } : {}),
  };
}

export function PartyFields({ party, onChange, errors = {} }: { party: Party; onChange: (party: Party) => void; errors?: { registration?: string; driver?: string } }) {
  const { t, i18n } = useTranslation();
  const { api } = useApp();
  const lang = i18n.language;
  const newDriver = !party.driverId && searchable(party.driverName);

  function pickVehicle(vehicle: GateVehicle) {
    // A picked vehicle brings its usual driver and buyer; both can still be changed.
    const keepDriver = party.driverId || party.driverName.trim();
    onChange({
      ...party,
      registration: vehicle.registration,
      vehicleOpen: false,
      ...(keepDriver ? {} : { driverId: vehicle.gate_driver_id, driverName: vehicle.driver_name ?? '', driverOpen: !vehicle.driver_name }),
      customer: party.customer ?? vehicle.customer,
    });
  }

  function pickDriver(driver: GateDriver) {
    // One driver usually loads for one buyer (owner): his customer is filled in.
    onChange({
      ...party,
      driverId: driver.id,
      driverName: driver.name,
      phone: driver.phone ?? '',
      customer: driver.customer ?? party.customer,
      registration: party.registration || (driver.last_vehicle ?? ''),
      driverOpen: false,
    });
  }

  return (
    <>
      <SuggestField
        label={t('gate.vehicle')}
        value={party.registration}
        onChangeText={text => onChange({ ...party, registration: tidyRegistration(text), vehicleOpen: true })}
        name="gate-vehicles"
        search={api.gateVehicles}
        toRow={v => ({ key: v.registration, title: v.registration, subtitle: [v.driver_name, v.customer?.name ?? t('gate.walkIn'), v.last_loaded_at ? formatDay(v.last_loaded_at, lang) : null].filter(Boolean).join(' · ') })}
        onPick={pickVehicle}
        open={party.vehicleOpen}
        icon="bus-outline"
        hint={t('gate.vehicleHint')}
        error={errors.registration}
        autoCapitalize="characters"
      />
      <SuggestField
        label={t('gate.driver')}
        value={party.driverName}
        onChangeText={text => onChange({ ...party, driverName: text, driverId: null, driverOpen: true })}
        name="gate-drivers"
        search={api.gateDrivers}
        toRow={d => ({ key: String(d.id), title: d.name, subtitle: [d.phone, d.customer?.name, d.last_vehicle].filter(Boolean).join(' · ') })}
        onPick={pickDriver}
        open={party.driverOpen}
        icon="person-outline"
        hint={newDriver ? t('gate.newDriver', { name: party.driverName.trim() }) : t('gate.driverHint')}
        error={errors.driver}
        autoCapitalize="words"
      />
      {newDriver ? (
        <TextField label={t('gate.phone')} value={party.phone} onChangeText={phone => onChange({ ...party, phone })} keyboardType="phone-pad" hint={t('gate.phoneHint')} />
      ) : null}
    </>
  );
}
