import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { GateSaved } from '@/components/gate-saved';
import { Header } from '@/components/header';
import { List, ListRow } from '@/components/list';
import { emptyParty, PartyFields, partyBody, type Party } from '@/components/load-party';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { Stepper } from '@/components/stepper';
import { errorText } from '@/lib/errors';
import { formatQuantity } from '@/lib/format';
import { saveGateWrite } from '@/lib/gate';
import { useApp, useServerQuery } from '@/state/app';

// Route A (plan 13): the office sold and was paid; the loader loads against
// the sale. Never more than is left: the server refuses, in words (§8a).
export default function LoadPaidSale() {
  const { t, i18n } = useTranslation();
  const { api, queue, online, newKey } = useApp();
  const queryClient = useQueryClient();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const query = useServerQuery(['gate-sales'], api.gateSalesToLoad);
  const sale = query.data?.data.data.find(s => s.id === id);
  const lang = i18n.language;
  const [party, setParty] = useState<Party>(emptyParty);
  const [bags, setBags] = useState('');
  const [missing, setMissing] = useState<{ registration?: boolean; bags?: boolean }>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [saved, setSaved] = useState<{ queued: boolean; warnings: string[] }>();
  const key = useRef(newKey());

  if (query.isPending) return <Screen header={<Header back={t('gate.loading.title')} />}><LoadingView /></Screen>;
  if (query.error || !sale) {
    return (
      <Screen header={<Header back={t('gate.loading.title')} />}>
        {query.error ? <ErrorView error={query.error} onRetry={() => query.refetch()} /> : <EmptyState icon="bus-outline" title={t('common.notFound')} />}
      </Screen>
    );
  }
  const customer = sale.customer?.name ?? t('gate.walkIn');
  if (saved) return <GateSaved title={customer} {...saved} />;

  async function save() {
    const quantity = Number(bags);
    const gaps = { registration: !party.registration.trim(), bags: !(quantity > 0 && Number.isInteger(quantity)) };
    setMissing(gaps);
    if (gaps.registration || gaps.bags) return;
    setBusy(true);
    setError(undefined);
    try {
      const result = await saveGateWrite({ online, queue, write: api.gateWrite }, {
        kind: 'gate_load',
        path: api.gateSaleLoadPath(id),
        body: { quantity, ...partyBody(party), loaded_at: new Date().toISOString() },
        label: t('gate.loadLabel', { bags: quantity, vehicle: `${party.registration.trim()} · ${customer}` }),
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
      header={<Header back={t('gate.loading.title')} title={customer} subtitle={[sale.invoice?.name, sale.product?.name].filter(Boolean).join(' · ')} />}
      footer={
        <>
          {!online ? <Notice tone="waiting" message={t('gate.offlineOk')} /> : null}
          {error ? <Notice tone="problem" message={errorText(t, error)} /> : null}
          <Button label={t('gate.saveLoad')} icon="checkmark" onPress={save} loading={busy} />
        </>
      }>
      {/* The server's two figures; the phone does not work out what is left. */}
      <List>
        <ListRow title={t('gate.sale.paid')} value={`${formatQuantity(sale.bags_paid, lang)} ${sale.uom ?? ''}`.trim()} />
        <ListRow title={t('gate.sale.loaded')} value={`${formatQuantity(sale.bags_loaded, lang)} ${sale.uom ?? ''}`.trim()} />
      </List>
      <Stepper label={t('gate.bagsNow')} value={bags} onChange={text => { setBags(text); setMissing({ ...missing, bags: false }); }} error={missing.bags ? t('gate.bagsMissing') : undefined} hint={t('gate.sale.hint')} />
      <PartyFields party={party} onChange={setParty} errors={{ registration: missing.registration ? t('gate.vehicleMissing') : undefined }} />
    </Screen>
  );
}
