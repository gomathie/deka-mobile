import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { GateSaved } from '@/components/gate-saved';
import { Header } from '@/components/header';
import { List, ListRow } from '@/components/list';
import { emptyParty, PartyFields, partyBody, type Party } from '@/components/load-party';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { ErrorView, LoadingView } from '@/components/state-views';
import { Stepper } from '@/components/stepper';
import { errorText } from '@/lib/errors';
import { RequestError } from '@/lib/session';
import { saveGateWrite } from '@/lib/gate';
import { useApp, useServerQuery } from '@/state/app';

// Route B (plan 13): water leaves the gate before the invoice; the office
// makes the invoice later. May wait on the phone (owner, 2026-12-21).
export default function LoadWithoutInvoice() {
  const { t } = useTranslation();
  const { api, queue, online, newKey } = useApp();
  const queryClient = useQueryClient();
  const options = useServerQuery(['gate-options'], api.gateFormOptions);
  const products = options.data?.data.data.products ?? [];
  const [party, setParty] = useState<Party>(emptyParty);
  const [productId, setProductId] = useState<number>();
  const [bags, setBags] = useState('');
  const [missing, setMissing] = useState<{ registration?: boolean; bags?: boolean; product?: boolean }>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [saved, setSaved] = useState<{ queued: boolean; warnings: string[] }>();
  const key = useRef(newKey());

  if (options.isPending) return <Screen header={<Header back={t('gate.loading.title')} />}><LoadingView /></Screen>;
  // The product list needs the sell right on the server for now: a loader
  // without it is told to ask a supervisor, not shown an error (lead, 2026-12-22).
  if (options.error instanceof RequestError && options.error.status === 403) return <Screen header={<Header back={t('gate.loading.title')} title={t('gate.free.title')} />}><Notice tone="waiting" message={t('gate.free.askSupervisor')} /></Screen>;
  if (options.error) return <Screen header={<Header back={t('gate.loading.title')} />}><ErrorView error={options.error} onRetry={() => options.refetch()} /></Screen>;

  // One gate product needs no choice.
  const product = products.length === 1 ? products[0] : products.find(p => p.id === productId);

  function again() {
    key.current = newKey();
    setParty(emptyParty);
    setBags('');
    setSaved(undefined);
  }

  if (saved) return <GateSaved title={t('gate.free.title')} {...saved} again={again} />;

  async function save() {
    const quantity = Number(bags);
    const gaps = { registration: !party.registration.trim(), bags: !(quantity > 0 && Number.isInteger(quantity)), product: !product };
    setMissing(gaps);
    if (gaps.registration || gaps.bags || gaps.product) return;
    setBusy(true);
    setError(undefined);
    try {
      const result = await saveGateWrite({ online, queue, write: api.gateWrite }, {
        kind: 'gate_load',
        path: api.gateLoadPath,
        // The time it happened, from the phone: a load sent later keeps its own day (§8a).
        body: { product_id: product!.id, quantity, customer_id: party.customer?.id ?? null, ...partyBody(party), loaded_at: new Date().toISOString() },
        label: t('gate.loadLabel', { bags: quantity, vehicle: party.registration.trim() }),
        key: key.current,
      });
      if (!result.queued) await queryClient.invalidateQueries({ predicate: q => q.queryKey.includes('gate-sales') });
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
      header={<Header back={t('gate.loading.title')} title={t('gate.free.title')} subtitle={t('gate.free.subtitle')} />}
      footer={
        <>
          {!online ? <Notice tone="waiting" message={t('gate.offlineOk')} /> : null}
          {error ? <Notice tone="problem" message={errorText(t, error)} /> : null}
          <Button label={t('gate.saveLoad')} icon="checkmark" onPress={save} loading={busy} />
        </>
      }>
      <PartyFields party={party} onChange={setParty} errors={{ registration: missing.registration ? t('gate.vehicleMissing') : undefined }} />
      <List>
        <ListRow
          icon="people-outline"
          tone="neutral"
          title={party.customer?.name ?? t('gate.walkIn')}
          subtitle={t('gate.buyer')}
          trailing={party.customer ? <Button small variant="plain" label={t('gate.walkIn')} onPress={() => setParty({ ...party, customer: null })} /> : undefined}
        />
      </List>
      {products.length > 1 ? (
        <Segmented label={t('gate.product')} options={products.map(p => ({ value: String(p.id), label: p.name, tone: 'neutral' as const }))} value={productId ? String(productId) : undefined} onChange={value => { setProductId(Number(value)); setMissing({ ...missing, product: false }); }} />
      ) : null}
      {missing.product ? <Notice tone="problem" message={t('gate.productMissing')} /> : null}
      <Stepper label={t('gate.bags')} value={bags} onChange={text => { setBags(text); setMissing({ ...missing, bags: false }); }} error={missing.bags ? t('gate.bagsMissing') : undefined} />
    </Screen>
  );
}
