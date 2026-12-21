import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Header } from '@/components/header';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { PickerField } from '@/components/sheet';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { TextField } from '@/components/text-field';
import { recentDays } from '@/lib/dates';
import { errorText, fieldError } from '@/lib/errors';
import { amountInput, currencySymbol, formatMoney } from '@/lib/format';
import { stillOwed } from '@/lib/status';
import { nextKey } from '@/lib/write-key';
import { useApp, useServerQuery } from '@/state/app';

export default function RecordPayment() {
  const { t, i18n } = useTranslation();
  const { api, online, newKey, company } = useApp();
  const queryClient = useQueryClient();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const query = useServerQuery(['invoice', id], () => api.invoice(id), { enabled: id > 0 });
  const options = useServerQuery(['payment-options', id], () => api.paymentOptions(id), { enabled: id > 0 });
  const invoice = query.data?.data.data;
  const lang = i18n.language;
  const days = recentDays(t, lang);

  const [amount, setAmount] = useState<string>();
  const [date, setDate] = useState(days[0].value);
  const [journal, setJournal] = useState<string>();
  const [reference, setReference] = useState('');
  const [openSheet, setOpenSheet] = useState<'date' | 'journal'>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [missing, setMissing] = useState(false);
  // Money is never queued (protected decision "Offline writes"). One key per
  // form: a double tap, or a retry after a lost answer, pays once.
  const key = useRef(newKey());
  // What went out with that key. The server compares the repeat with the
  // first request, and a lost payment may already have changed the amount
  // due or the usual account: without this the repeat would differ and get a
  // 409 instead of the first answer (lead, 2026-12-20 04:14).
  const [sent, setSent] = useState<{ amount: string; journal?: string }>();

  if (query.isPending) return <Screen header={<Header back={t('invoices.title')} />}><LoadingView /></Screen>;
  if (query.error || !invoice) {
    return (
      <Screen header={<Header back={t('invoices.title')} />}>
        {query.error ? <ErrorView error={query.error} onRetry={() => query.refetch()} /> : <EmptyState icon="receipt-outline" title={t('common.notFound')} />}
      </Screen>
    );
  }

  const currency = invoice.currency?.name ?? company?.currency ?? '';
  // Starts at what the server says is due; the person may lower it.
  const value = amount ?? sent?.amount ?? amountInput(String(Number(invoice.amount_residual)));
  const ways = options.data?.data.data;
  const journalOptions = (ways?.journals ?? []).map(j => ({ value: String(j.id), label: j.name }));
  // The server's default (the person's last-used way) is shown chosen, so the
  // cashier sees where the money goes before paying.
  const fallback = journalOptions.some(o => o.value === String(ways?.default_journal_id)) ? String(ways?.default_journal_id) : undefined;
  const chosenJournal = journal ?? (sent ? sent.journal : fallback);

  // Allowed: the server keeps the rest as the customer's credit (lead, 2026-12-19).
  // Not after a lost answer: the amount due may already count this payment.
  const over = !sent && Number(value) > Number(invoice.amount_residual);

  async function submit() {
    if (!(Number(value) > 0)) {
      setMissing(true);
      return;
    }
    setBusy(true);
    setError(undefined);
    setSent({ amount: value, journal: chosenJournal });
    // Fresh figures everywhere: from the server, never worked out here.
    const refresh = () => queryClient.invalidateQueries({ predicate: q => q.queryKey.some(part => ['invoice', 'invoices', 'customer', 'balance', 'customer-invoices', 'attention', 'today'].includes(String(part))) });
    try {
      await api.pay(id, { amount: value, payment_date: date, journal_id: chosenJournal ? Number(chosenJournal) : undefined, communication: reference.trim() || undefined }, key.current);
      await refresh();
      router.back();
    } catch (failure) {
      const next = nextKey(failure, key.current, newKey);
      // Refused: nothing was booked, so the form follows the server again.
      // Otherwise it may be booked: someone who leaves this screen must not
      // find the old amount due and pay a second time under a new key.
      if (next !== key.current) setSent(undefined);
      else void refresh().catch(() => {});
      key.current = next;
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  const general = error && !fieldError(error, 'amount') && !fieldError(error, 'journal_id') && !fieldError(error, 'payment_date');

  return (
    <Screen
      gap={16}
      header={
        <Header
          back={invoice.name}
          title={t('payment.title')}
          subtitle={t('payment.due', { customer: invoice.invoice_partner_display_name ?? invoice.partner?.name ?? '', amount: formatMoney(invoice.amount_residual, currency, lang) })}
        />
      }
      footer={
        <>
          {!online ? <Notice tone="waiting" message={t('payment.offline')} /> : null}
          {general ? <Notice tone="problem" message={errorText(t, error)} /> : null}
          <Button
            label={Number(value) > 0 ? t('payment.submit', { amount: formatMoney(value, currency, lang) }) : t('invoices.recordPayment')}
            onPress={submit}
            loading={busy}
            disabled={!online || busy || (!sent && !stillOwed(invoice))}
          />
        </>
      }>
      <TextField
        label={t('payment.amount')}
        value={value}
        onChangeText={text => { setAmount(amountInput(text)); setMissing(false); }}
        keyboardType="decimal-pad"
        big
        prefix={currencySymbol(currency, lang)}
        hint={over ? undefined : t('payment.amountHint')}
        error={missing ? t('payment.amountMissing') : fieldError(error, 'amount')}
      />
      {over ? <Notice icon="cash-outline" message={t('payment.over')} /> : null}
      <PickerField
        label={t('payment.date')}
        icon="calendar-outline"
        options={days}
        value={date}
        placeholder={t('common.choose')}
        onChange={setDate}
        open={openSheet === 'date'}
        setOpen={open => setOpenSheet(open ? 'date' : undefined)}
        error={fieldError(error, 'payment_date')}
      />
      {/* Shows only when the payment options load; otherwise the server chooses (lead, 14:40). */}
      {journalOptions.length ? (
        <PickerField
          label={t('payment.paidInto')}
          subtitle={t('payment.paidIntoHint')}
          icon="wallet-outline"
          options={journalOptions}
          value={chosenJournal}
          placeholder={t('payment.paidIntoDefault')}
          onChange={setJournal}
          open={openSheet === 'journal'}
          setOpen={open => setOpenSheet(open ? 'journal' : undefined)}
          error={fieldError(error, 'journal_id')}
        />
      ) : null}
      <TextField
        label={`${t('payment.reference')} ${t('common.optional')}`}
        placeholder={t('payment.referencePlaceholder')}
        value={reference}
        onChangeText={setReference}
        autoCapitalize="none"
        maxLength={120}
      />
    </Screen>
  );
}
