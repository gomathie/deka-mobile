import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { GateSaved } from '@/components/gate-saved';
import { JournalPick, pickedJournal } from '@/components/journal-pick';
import { Header } from '@/components/header';
import { List, ListRow } from '@/components/list';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { Text } from '@/components/text';
import type { WaitingLoad } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { formatMoney, formatQuantity } from '@/lib/format';
import { useToday } from '@/lib/use-today';
import { when } from '@/lib/when';
import { useApp, useServerQuery } from '@/state/app';

type How = 'cash' | 'credit';

// Route B, later (plan 13 §6.4, GF-6): a load left the gate without an invoice
// and waits here until the office makes one. The server invoices the load's own
// order, so stock does not move twice. Making an invoice is never offline
// (protected decision "Offline writes"); price and total come from DEKA.
export default function WaitingForInvoice() {
  const { t, i18n } = useTranslation();
  const { api, online, newKey, company } = useApp();
  const queryClient = useQueryClient();
  const lang = i18n.language;
  const today = useToday(company?.timezone);
  const query = useServerQuery(['gate-waiting'], api.waitingLoads);
  const rows = query.data?.data.data ?? [];
  const options = useServerQuery(['gate-options'], api.gateFormOptions);
  const journals = options.data?.data.data.journals ?? [];
  const [journalId, setJournalId] = useState<number>();
  const [chosenId, setChosenId] = useState<number>();
  const [how, setHow] = useState<How>('cash');
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [saved, setSaved] = useState<{ invoice: string | null; warnings: string[] }>();
  const key = useRef(newKey());

  const load = rows.find(row => row.id === chosenId);
  const quote = useServerQuery(['gate-quote', load?.customer?.id ?? 0, load?.product.id ?? 0, load?.quantity ?? '0'], () => api.gateQuote(load!.customer?.id ?? null, load!.product.id, Number(load!.quantity)), {
    enabled: online && Boolean(load),
  });
  const price = load ? quote.data?.data.data : undefined;

  if (saved) {
    return <GateSaved title={t('gate.waiting.title')} queued={false} warnings={[saved.invoice ? t('gate.waiting.made', { invoice: saved.invoice }) : t('gate.sell.made'), ...saved.warnings]} />;
  }

  function choose(row: WaitingLoad) {
    setChosenId(row.id === chosenId ? undefined : row.id);
    setHow('cash');
    setMissing(false);
    setError(undefined);
    key.current = newKey();
  }

  async function make() {
    if (!load) return;
    const journal = pickedJournal(journals, journalId);
    const security = load.payment_state === 'with_security';
    if (!security && how === 'cash' && !journal) { setMissing(true); return; }
    setBusy(true);
    setError(undefined);
    try {
      const answer = await api.invoiceLoad(load.id, security ? {} : how === 'credit' ? { on_credit: true } : { journal_id: journal }, key.current);
      await queryClient.invalidateQueries({ predicate: q => q.queryKey.includes('gate-waiting') });
      setSaved({ invoice: answer.data.invoice?.name ?? null, warnings: answer.warnings ?? [] });
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  const methods: { value: How; label: string; tone: 'neutral' }[] = [
    { value: 'cash', label: t('gate.method.cash'), tone: 'neutral' },
    ...(price?.may_be_on_credit ? [{ value: 'credit' as const, label: t('gate.credit'), tone: 'neutral' as const }] : []),
  ];
  const buyer = (row: WaitingLoad) => row.customer?.name ?? t('gate.walkIn');

  return (
    <Screen
      gap={12}
      onRefresh={() => query.refetch()}
      refreshing={query.isRefetching}
      header={<Header back={t('gate.waiting.back')} title={t('gate.waiting.title')} subtitle={t('gate.waiting.subtitle')} />}
      footer={load ? (
        <>
          {!online ? <Notice tone="problem" message={t('gate.waiting.needsNetwork')} /> : null}
          {error ? <Notice tone="problem" message={errorText(t, error)} /> : null}
          <Button label={t('gate.waiting.make')} icon="checkmark" onPress={make} loading={busy} disabled={!online} />
        </>
      ) : undefined}>
      {query.isPending ? (
        <LoadingView />
      ) : query.error ? (
        <ErrorView error={query.error} onRetry={() => query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon="document-text-outline" title={t('gate.waiting.empty')} message={t('gate.waiting.emptyBody')} />
      ) : (
        <>
          <List>
            {rows.map(row => (
              <ListRow key={row.id} icon={row.id === chosenId ? 'checkmark-circle' : 'bus-outline'} tone={row.id === chosenId ? 'good' : 'neutral'}
                title={buyer(row)}
                subtitle={[t('gate.waiting.bags', { n: formatQuantity(row.quantity, lang), product: row.product.name }), row.registration, row.driver_name, when(row.loaded_at, lang, today, t('common.today'))].filter(Boolean).join(' · ')}
                chip={row.payment_state === 'with_security' ? { label: t('gate.waiting.securityTook'), tone: 'waiting' } : undefined}
                accessibilityLabel={row.id === chosenId ? t('gate.money.chosen', { name: buyer(row) }) : buyer(row)}
                onPress={() => choose(row)} />
            ))}
          </List>
          {load ? (
            <>
              <Text size={17} weight={600} accessibilityRole="header">{t('gate.waiting.invoiceFor', { name: buyer(load) })}</Text>
              {price ? (
                <List>
                  <ListRow title={t('gate.sell.price')} value={formatMoney(price.price_unit, company?.currency ?? '', lang)} valueNote={t('gate.fromDeka')} />
                  <ListRow title={t('gate.sell.total')} value={formatMoney(price.total, company?.currency ?? '', lang)} valueNote={t('gate.fromDeka')} />
                </List>
              ) : quote.error ? <Notice tone="problem" message={errorText(t, quote.error)} /> : null}
              {/* Security holds money for this load: it pays the invoice at handover, so the office chooses nothing (lead, §8a). */}
              {load.payment_state === 'with_security' ? (
                <Notice tone="sand" icon="cash-outline" message={t('gate.waiting.withSecurity')} />
              ) : (
                <>
                  <Segmented label={t('gate.sell.how')} options={methods} value={how} onChange={value => setHow(value)} />
                  {how === 'cash' ? <JournalPick journals={journals} value={journalId} onChange={id => { setJournalId(id); setMissing(false); }} missing={missing} /> : null}
                </>
              )}
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}
