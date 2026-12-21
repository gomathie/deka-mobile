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
import { SuggestField } from '@/components/suggest-field';
import { TextField } from '@/components/text-field';
import { errorText } from '@/lib/errors';
import { formatMoney } from '@/lib/format';
import { useApp, useServerQuery } from '@/state/app';

type How = 'cash' | 'mobile_money' | 'credit';

// Route A (plan 13): the office sells at the gate. The server makes the order,
// the invoice and the payment, or the credit for a customer on the credit list,
// so it is online only (protected decision "Offline writes"). Price and total
// come from DEKA (gate/quote); the phone works out nothing.
export default function GateSale() {
  const { t, i18n } = useTranslation();
  const { api, online, newKey } = useApp();
  const queryClient = useQueryClient();
  const lang = i18n.language;
  const options = useServerQuery(['gate-options'], api.gateFormOptions);
  const products = options.data?.data.data.products ?? [];
  const [party, setParty] = useState<Party>(emptyParty);
  const [customerText, setCustomerText] = useState('');
  const [customerOpen, setCustomerOpen] = useState(true);
  const [productId, setProductId] = useState<number>();
  const [bags, setBags] = useState('');
  const [how, setHow] = useState<How>('cash');
  const [reference, setReference] = useState('');
  const [missing, setMissing] = useState<{ bags?: boolean; product?: boolean; reference?: boolean }>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [saved, setSaved] = useState<{ invoice: string | null; warnings: string[] }>();
  const key = useRef(newKey());

  const product = products.length === 1 ? products[0] : products.find(p => p.id === productId);
  const quantity = Number(bags);
  const customerId = party.customer?.id ?? null;
  const quote = useServerQuery(['gate-quote', customerId ?? 0, product?.id ?? 0, quantity], () => api.gateQuote(customerId, product!.id, quantity), {
    enabled: online && Boolean(product) && quantity > 0 && Number.isInteger(quantity),
  });
  const price = quote.data?.data.data;

  if (options.isPending) return <Screen header={<Header back={t('gate.sell.back')} />}><LoadingView /></Screen>;
  if (options.error) return <Screen header={<Header back={t('gate.sell.back')} />}><ErrorView error={options.error} onRetry={() => options.refetch()} /></Screen>;
  if (saved) {
    return <GateSaved title={t('gate.sell.title')} queued={false} warnings={[saved.invoice ? t('gate.sell.madeInvoice', { invoice: saved.invoice }) : t('gate.sell.made'), ...saved.warnings]} />;
  }

  async function save() {
    const gaps = { bags: !(quantity > 0 && Number.isInteger(quantity)), product: !product, reference: how === 'mobile_money' && !reference.trim() };
    setMissing(gaps);
    if (gaps.bags || gaps.product || gaps.reference) return;
    setBusy(true);
    setError(undefined);
    try {
      const answer = await api.gateSell({
        customer_id: customerId,
        product_id: product!.id,
        quantity,
        payment: how,
        reference: how === 'mobile_money' ? reference.trim() : undefined,
        ...partyBody(party),
      }, key.current);
      await queryClient.invalidateQueries({ predicate: q => q.queryKey.includes('gate-sales') });
      setSaved({ invoice: answer.data.invoice?.name ?? null, warnings: answer.warnings ?? [] });
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  const methods: { value: How; label: string; tone: 'neutral' }[] = [
    { value: 'cash', label: t('gate.method.cash'), tone: 'neutral' },
    { value: 'mobile_money', label: t('gate.method.mobile_money'), tone: 'neutral' },
    ...(price?.credit_allowed ? [{ value: 'credit' as const, label: t('gate.credit'), tone: 'neutral' as const }] : []),
  ];

  return (
    <Screen
      gap={16}
      header={<Header back={t('gate.sell.back')} title={t('gate.sell.title')} subtitle={t('gate.sell.subtitle')} />}
      footer={
        <>
          {!online ? <Notice tone="problem" message={t('gate.sell.needsNetwork')} /> : null}
          {error ? <Notice tone="problem" message={errorText(t, error)} /> : null}
          <Button label={t('gate.sell.save')} icon="checkmark" onPress={save} loading={busy} disabled={!online} />
        </>
      }>
      <SuggestField
        label={t('gate.buyer')}
        value={customerText}
        onChangeText={text => { setCustomerText(text); setCustomerOpen(true); setParty({ ...party, customer: null }); }}
        name="gate-customers"
        search={api.gateCustomers}
        toRow={c => ({ key: String(c.id), title: c.name })}
        onPick={c => { setCustomerText(c.name); setCustomerOpen(false); setParty({ ...party, customer: c }); }}
        open={customerOpen}
        icon="people-outline"
        hint={party.customer ? undefined : t('gate.sell.walkInHint')}
        autoCapitalize="words"
      />
      <PartyFields party={party} onChange={next => { setParty(next); if (next.customer && next.customer !== party.customer) { setCustomerText(next.customer.name); setCustomerOpen(false); } }} />
      {products.length > 1 ? (
        <Segmented label={t('gate.product')} options={products.map(p => ({ value: String(p.id), label: p.name, tone: 'neutral' as const }))} value={productId ? String(productId) : undefined} onChange={value => { setProductId(Number(value)); setMissing({ ...missing, product: false }); }} />
      ) : null}
      {missing.product ? <Notice tone="problem" message={t('gate.productMissing')} /> : null}
      <Stepper label={t('gate.sell.bags')} value={bags} onChange={text => { setBags(text); setMissing({ ...missing, bags: false }); }} error={missing.bags ? t('gate.bagsMissing') : undefined} />
      {price ? (
        <List>
          <ListRow title={t('gate.sell.price')} value={formatMoney(price.unit_price, price.currency, lang)} valueNote={t('gate.fromDeka')} />
          <ListRow title={t('gate.sell.total')} value={formatMoney(price.total, price.currency, lang)} valueNote={t('gate.fromDeka')} />
        </List>
      ) : quote.error ? <Notice tone="problem" message={errorText(t, quote.error)} /> : null}
      <Segmented label={t('gate.sell.how')} options={methods} value={how} onChange={value => setHow(value)} />
      {how === 'mobile_money' ? (
        <TextField label={t('gate.money.reference')} value={reference} onChangeText={text => { setReference(text); setMissing({ ...missing, reference: false }); }} error={missing.reference ? t('gate.money.referenceMissing') : undefined} />
      ) : null}
    </Screen>
  );
}
