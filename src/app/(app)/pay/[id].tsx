import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { PageTitle } from '@/components/page-title';
import { Screen } from '@/components/screen';
import { PickerField } from '@/components/sheet';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { TextField } from '@/components/text-field';
import { useTheme } from '@/hooks/use-theme';
import { recentDays } from '@/lib/dates';
import { errorText, fieldError } from '@/lib/errors';
import { amountInput, currencySymbol, formatMoney } from '@/lib/format';
import { stillOwed } from '@/lib/status';
import { useApp, useServerQuery } from '@/state/app';

export default function RecordPayment() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { api, online, newKey, company } = useApp();
  const queryClient = useQueryClient();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const query = useServerQuery(['invoice', id], () => api.invoice(id), { enabled: id > 0 });
  const journals = useServerQuery(['payment-journals'], api.paymentJournals);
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

  if (query.isPending) return <Screen><PageTitle back={t('invoices.title')} /><LoadingView /></Screen>;
  if (query.error || !invoice) {
    return (
      <Screen>
        <PageTitle back={t('invoices.title')} />
        {query.error ? <ErrorView message={errorText(t, query.error)} onRetry={() => query.refetch()} /> : <EmptyState icon="receipt-outline" title={t('common.notFound')} />}
      </Screen>
    );
  }

  const currency = invoice.currency?.name ?? company?.currency ?? '';
  // Starts at what the server says is due; the person may lower it.
  const value = amount ?? amountInput(String(Number(invoice.amount_residual)));
  const journalOptions = (journals.data?.data.data ?? []).map(j => ({ value: String(j.id), label: j.name }));

  async function submit() {
    if (!(Number(value) > 0)) {
      setMissing(true);
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      await api.pay(id, { amount: value, payment_date: date, journal_id: journal ? Number(journal) : undefined, communication: reference.trim() || undefined }, key.current);
      await queryClient.invalidateQueries({ predicate: q => q.queryKey.some(part => ['invoice', 'invoices', 'customer', 'balance', 'customer-invoices', 'attention', 'today'].includes(String(part))) });
      router.back();
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  const general = error && !fieldError(error, 'amount') && !fieldError(error, 'journal_id') && !fieldError(error, 'payment_date');

  return (
    <Screen
      footer={
        <>
          {!online ? <Notice tone="warning" message={t('payment.offline')} /> : null}
          {general ? <Notice tone="danger" message={errorText(t, error)} /> : null}
          <Button
            label={Number(value) > 0 ? t('payment.submit', { amount: formatMoney(value, currency, lang) }) : t('invoices.recordPayment')}
            onPress={submit}
            loading={busy}
            disabled={!online || busy || !stillOwed(invoice)}
          />
        </>
      }>
      <PageTitle
        back={invoice.name}
        title={t('payment.title')}
        subtitle={t('payment.due', { customer: invoice.invoice_partner_display_name ?? invoice.partner?.name ?? '', amount: formatMoney(invoice.amount_residual, currency, lang) })}
      />
      <TextField
        label={t('payment.amount')}
        value={value}
        onChangeText={text => { setAmount(amountInput(text)); setMissing(false); }}
        keyboardType="decimal-pad"
        style={styles.amount}
        leading={<Text style={[styles.currency, { color: colors.textSecondary }]}>{currencySymbol(currency, lang)}</Text>}
        hint={t('payment.amountHint')}
        error={missing ? t('payment.amountMissing') : fieldError(error, 'amount')}
      />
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
      {/* The server uses its usual journal when none is sent; the field shows only if journals load. */}
      {journalOptions.length ? (
        <PickerField
          label={t('payment.paidInto')}
          subtitle={t('payment.paidIntoHint')}
          icon="wallet-outline"
          options={journalOptions}
          value={journal}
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

const styles = StyleSheet.create({
  amount: { fontSize: 24, fontWeight: '800', fontVariant: ['tabular-nums'] },
  currency: { fontSize: 15, fontWeight: '800' },
});
