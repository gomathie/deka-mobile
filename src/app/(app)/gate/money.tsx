import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { GateSaved } from '@/components/gate-saved';
import { Header } from '@/components/header';
import { List, ListRow } from '@/components/list';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import { errorText } from '@/lib/errors';
import { currencySymbol, formatMoney, formatQuantity, formatTime } from '@/lib/format';
import { saveGateWrite } from '@/lib/gate';
import { useApp, useServerQuery } from '@/state/app';

type Method = 'cash' | 'mobile_money';

// Security's record of money held (A-GF-4): not a payment until the office
// accepts it at handover, online. It may wait on the phone (owner,
// 2026-12-21). Someone with the right may record it for a guard who has no
// smartphone (D-GF-16); the server decides, the phone only hides the field.
export default function RecordMoney() {
  const { t, i18n } = useTranslation();
  const { api, queue, online, newKey, access, company } = useApp();
  const queryClient = useQueryClient();
  const lang = i18n.language;
  const currency = company?.currency ?? '';
  const forOthers = access.gate_collections_for_others === true;
  const people = useServerQuery(['gate-security'], api.gateSecurityPeople, { enabled: forOthers });
  const [whose, setWhose] = useState<'me' | 'other'>('me');
  const [personId, setPersonId] = useState<number>();
  const [personName, setPersonName] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<Method>('cash');
  const [reference, setReference] = useState('');
  const [loadId, setLoadId] = useState<number>();
  // Mobile Money is taken for a load (lead, v1.25.14): the server refuses it
  // without `gate_load_id`, so the phone asks which load first. Cash needs none.
  const loads = useServerQuery(['gate-waiting'], api.waitingLoads, { enabled: method === 'mobile_money' });
  const waiting = loads.data?.data.data ?? [];
  const [missing, setMissing] = useState<{ amount?: boolean; person?: boolean; reference?: boolean; load?: boolean }>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [saved, setSaved] = useState<{ queued: boolean; warnings: string[] }>();
  const key = useRef(newKey());

  const other = forOthers && whose === 'other';
  const person = people.data?.data.data.find(p => p.id === personId);
  const heldBy = other ? person?.name ?? personName.trim() : '';

  if (saved) return <GateSaved title={t('gate.money.record')} {...saved} />;

  async function save() {
    const value = amount.replace(/\s/g, '').replace(',', '.');
    const gaps = {
      amount: !(Number(value) > 0),
      person: other && !personId && !personName.trim(),
      reference: method === 'mobile_money' && !reference.trim(),
      load: method === 'mobile_money' && !waiting.some(l => l.id === loadId),
    };
    setMissing(gaps);
    if (gaps.amount || gaps.person || gaps.reference || gaps.load) return;
    setBusy(true);
    setError(undefined);
    try {
      const result = await saveGateWrite({ online, queue, write: api.gateWrite }, {
        kind: 'gate_collection',
        path: api.gateCollectionPath,
        body: {
          amount: value,
          method,
          reference: method === 'mobile_money' ? reference.trim() : undefined,
          gate_load_id: method === 'mobile_money' ? loadId : undefined,
          collected_at: new Date().toISOString(),
          // Either the guard from the list or a typed name, never both (lead, D-GF-16).
          ...(other ? (personId ? { collected_by_id: personId } : { collected_by_name: personName.trim() }) : {}),
        },
        label: [formatMoney(value, currency, lang), heldBy].filter(Boolean).join(' · '),
        key: key.current,
      });
      if (!result.queued) await queryClient.invalidateQueries({ predicate: q => q.queryKey.includes('gate-collections') });
      setSaved(result);
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      gap={16}
      header={<Header back={t('gate.money.title')} title={other ? t('gate.money.forGuard') : t('gate.money.record')} subtitle={other ? t('gate.money.forGuardSub') : t('gate.money.notPayment')} />}
      footer={
        <>
          {!online ? <Notice tone="waiting" message={t('gate.offlineOk')} /> : null}
          {error ? <Notice tone="problem" message={errorText(t, error)} /> : null}
          <Button label={heldBy ? t('gate.money.saveFor', { name: heldBy }) : t('gate.money.save')} icon="checkmark" onPress={save} loading={busy} />
        </>
      }>
      {forOthers ? (
        <Segmented label={t('gate.money.heldBy')} options={[{ value: 'me', label: t('gate.money.me'), tone: 'neutral' }, { value: 'other', label: t('gate.money.guard'), tone: 'neutral' }]} value={whose} onChange={setWhose} />
      ) : null}
      {other ? (
        <>
          {(people.data?.data.data ?? []).length ? (
            <List>
              {(people.data?.data.data ?? []).map(p => (
                <ListRow
                  key={p.id}
                  icon={p.id === personId ? 'checkmark-circle' : 'person-outline'}
                  tone={p.id === personId ? 'good' : 'neutral'}
                  title={p.name}
                  accessibilityLabel={p.id === personId ? t('gate.money.chosen', { name: p.name }) : p.name}
                  onPress={() => { setPersonId(p.id); setPersonName(''); setMissing({ ...missing, person: false }); }}
                />
              ))}
            </List>
          ) : null}
          <TextField
            label={t('gate.money.typeName')}
            value={personName}
            onChangeText={text => { setPersonName(text); setPersonId(undefined); setMissing({ ...missing, person: false }); }}
            autoCapitalize="words"
            error={missing.person ? t('gate.money.personMissing') : undefined}
          />
          <Notice tone="sand" icon="call-outline" message={t('gate.money.byPhoneNote')} />
        </>
      ) : null}
      <TextField
        label={t('gate.money.amount')}
        value={amount}
        onChangeText={text => { setAmount(text); setMissing({ ...missing, amount: false }); }}
        keyboardType="decimal-pad"
        big
        prefix={currencySymbol(currency, lang)}
        error={missing.amount ? t('gate.money.amountMissing') : undefined}
      />
      <Segmented label={t('gate.money.how')} options={[{ value: 'cash', label: t('gate.method.cash'), tone: 'neutral' }, { value: 'mobile_money', label: t('gate.method.mobile_money'), tone: 'neutral' }]} value={method} onChange={value => setMethod(value as Method)} />
      {method === 'mobile_money' ? (
        <>
          <TextField label={t('gate.money.reference')} value={reference} onChangeText={text => { setReference(text); setMissing({ ...missing, reference: false }); }} error={missing.reference ? t('gate.money.referenceMissing') : undefined} />
          <Text size={15} weight={600}>{t('gate.money.forLoad')}</Text>
          {loads.error ? <Notice tone="problem" message={errorText(t, loads.error)} /> : null}
          {!loads.isPending && !loads.error && waiting.length === 0 ? <Notice tone="sand" message={t('gate.money.noLoads')} /> : null}
          {waiting.length ? (
            <List>
              {waiting.map(l => (
                <ListRow
                  key={l.id}
                  icon={l.id === loadId ? 'checkmark-circle' : 'bus-outline'}
                  tone={l.id === loadId ? 'good' : 'neutral'}
                  title={l.registration}
                  subtitle={[l.driver_name, l.customer?.name ?? t('gate.walkIn'), formatTime(l.loaded_at, lang)].filter(Boolean).join(' · ')}
                  value={formatQuantity(l.quantity, lang)}
                  accessibilityLabel={l.id === loadId ? t('gate.money.chosen', { name: l.registration }) : l.registration}
                  onPress={() => { setLoadId(l.id); setMissing({ ...missing, load: false }); }}
                />
              ))}
            </List>
          ) : null}
          {missing.load ? <Notice tone="problem" message={t('gate.money.loadMissing')} /> : null}
        </>
      ) : null}
    </Screen>
  );
}
