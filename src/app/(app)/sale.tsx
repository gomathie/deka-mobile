import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Hint } from '@/components/card';
import { GateSaved } from '@/components/gate-saved';
import { Header } from '@/components/header';
import { List, ListRow } from '@/components/list';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { PickerField } from '@/components/sheet';
import { ErrorView, LoadingView } from '@/components/state-views';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import type { Named } from '@/lib/api';
import { errorText, fieldError } from '@/lib/errors';
import { formatMoney, formatTime, localDate } from '@/lib/format';
import { saveGateWrite } from '@/lib/gate';
import { draftEstimate, quantityValue } from '@/lib/sale';
import { useApp, useServerQuery } from '@/state/app';

type Line = { product?: string; quantity: string };

// Start a quotation (plan MA-A4, owner: "build now on stand-in", 2026-12-22).
// Draft sales are on the offline list (protected decision "Offline writes"):
// without a connection the quotation waits in the outbox with its
// Idempotency-Key and is sent once. It stays a quotation: the server
// confirms, numbers and posts it only online, and sets the price from its
// price list, so the phone's total is only a guide.
export default function DraftSale() {
  const { t, i18n } = useTranslation();
  const { api, queue, online, newKey } = useApp();
  const lang = i18n.language;
  const options = useServerQuery(['sales-options'], () => api.salesOptions());
  const [search, setSearch] = useState('');
  const [customer, setCustomer] = useState<Named>();
  const [term, setTerm] = useState<string>();
  const [lines, setLines] = useState<Line[]>([{ quantity: '' }]);
  const [note, setNote] = useState('');
  const [open, setOpen] = useState<string>();
  const [missing, setMissing] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [saved, setSaved] = useState<{ queued: boolean; warnings: string[] }>();
  const key = useRef(newKey());

  if (saved) return <GateSaved title={t('sale.title')} {...saved} />;
  if (options.isPending) return <Screen header={<Header back={t('tabs.new')} />}><LoadingView /></Screen>;
  const choices = options.data?.data.data;
  if (options.error || !choices) return <Screen header={<Header back={t('tabs.new')} />}><ErrorView error={options.error} onRetry={() => options.refetch()} /></Screen>;

  const paymentTerm = term ?? (choices.default_payment_term_id ? String(choices.default_payment_term_id) : undefined);
  const found = search.trim().length >= 2 ? choices.customers.filter(c => c.name.toLowerCase().includes(search.trim().toLowerCase())).slice(0, 8) : [];
  const products = choices.products.map(p => ({ value: String(p.id), label: p.name, note: p.price_unit ? `${formatMoney(p.price_unit, choices.currency, lang)} / ${p.uom ?? ''}`.trim() : undefined }));
  const estimate = draftEstimate(lines, choices.products);
  const setLine = (index: number, change: Partial<Line>) => setLines(lines.map((line, i) => (i === index ? { ...line, ...change } : line)));

  async function save() {
    if (!choices) return;
    const filled = lines.filter(line => line.product || line.quantity.trim());
    const gaps: Record<string, boolean> = { customer: !customer, term: !paymentTerm, lines: filled.length === 0 };
    filled.forEach((line, i) => { gaps[`product${i}`] = !line.product; gaps[`quantity${i}`] = !quantityValue(line.quantity); });
    setLines(filled.length ? filled : [{ quantity: '' }]);
    setMissing(gaps);
    if (Object.values(gaps).some(Boolean) || !customer) return;
    setBusy(true);
    setError(undefined);
    try {
      const result = await saveGateWrite({ online, queue, write: api.gateWrite }, {
        kind: 'draft_sale',
        path: api.draftSalePath,
        // No prices: the server's price list decides (plan 09 PL-7).
        body: {
          partner_id: customer.id,
          payment_term_id: Number(paymentTerm),
          date_order: localDate(),
          note: note.trim() || undefined,
          lines: filled.map(line => ({ product_id: Number(line.product), product_qty: quantityValue(line.quantity) })),
        },
        label: `${t('sale.title')} · ${customer.name}`,
        key: key.current,
      });
      setSaved(result);
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  const problem = error && !['partner_id', 'payment_term_id', 'lines'].some(name => fieldError(error, name)) ? errorText(t, error) : undefined;

  return (
    <Screen
      gap={14}
      header={<Header back={t('tabs.new')} title={t('sale.title')} />}
      footer={
        <>
          {!online ? <Notice tone="waiting" message={t('sale.offline')} /> : null}
          {problem ? <Notice tone="problem" message={problem} /> : null}
          <Button label={t('sale.save')} icon="checkmark" onPress={save} loading={busy} />
        </>
      }>
      {customer ? (
        <List>
          <ListRow icon="person-outline" title={customer.name} subtitle={t('sale.change')} onPress={() => { setCustomer(undefined); setSearch(''); }} />
        </List>
      ) : (
        <>
          <TextField label={t('sale.customer')} value={search} onChangeText={text => { setSearch(text); setMissing({ ...missing, customer: false }); }}
            hint={t('sale.customerHint')} error={missing.customer ? t('sale.customerMissing') : fieldError(error, 'partner_id')} />
          {found.length ? (
            <List>
              {found.map(c => <ListRow key={c.id} icon="person-outline" title={c.name} onPress={() => setCustomer(c)} />)}
            </List>
          ) : search.trim().length >= 2 ? <Hint>{t('sale.noCustomer')}</Hint> : null}
        </>
      )}
      <PickerField label={t('sale.terms')} icon="calendar-outline" placeholder={t('sale.choose')}
        options={choices.payment_terms.map(p => ({ value: String(p.id), label: p.name }))} value={paymentTerm} onChange={setTerm}
        open={open === 'term'} setOpen={o => setOpen(o ? 'term' : undefined)}
        error={missing.term ? t('sale.termsMissing') : fieldError(error, 'payment_term_id')} />
      <Text size={17} weight={600} accessibilityRole="header">{t('sale.lines')}</Text>
      {missing.lines ? <Hint danger>{t('sale.linesMissing')}</Hint> : null}
      {lines.map((line, index) => (
        <List key={index}>
          <PickerField label={t('sale.product', { n: index + 1 })} icon="cube-outline" placeholder={t('sale.choose')} options={products}
            value={line.product} onChange={value => { setLine(index, { product: value }); setMissing({ ...missing, [`product${index}`]: false }); }}
            open={open === `p${index}`} setOpen={o => setOpen(o ? `p${index}` : undefined)}
            error={missing[`product${index}`] ? t('sale.productMissing') : fieldError(error, `lines.${index}.product_id`)} />
          <TextField label={t('sale.quantity', { n: index + 1 })} value={line.quantity} keyboardType="decimal-pad"
            suffix={choices.products.find(p => String(p.id) === line.product)?.uom ?? undefined}
            onChangeText={text => { setLine(index, { quantity: text }); setMissing({ ...missing, [`quantity${index}`]: false }); }}
            error={missing[`quantity${index}`] ? t('sale.quantityMissing') : fieldError(error, `lines.${index}.product_qty`)} />
          {lines.length > 1 ? <Button label={t('sale.remove')} icon="trash-outline" variant="quiet" small onPress={() => setLines(lines.filter((_, i) => i !== index))} /> : null}
        </List>
      ))}
      <Button label={t('sale.addLine')} icon="add" variant="plain" onPress={() => setLines([...lines, { quantity: '' }])} />
      <TextField label={t('sale.note')} value={note} onChangeText={setNote} multiline />
      {estimate !== null ? <Hint>{t('sale.estimate', { amount: formatMoney(estimate, choices.currency, lang) })}</Hint> : null}
      {options.data?.fromCache ? <Hint>{t('common.savedCopy', { time: formatTime(options.data.savedAt, lang) })}</Hint> : null}
    </Screen>
  );
}
