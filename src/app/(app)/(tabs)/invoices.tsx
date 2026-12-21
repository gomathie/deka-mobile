import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { initials } from '@/components/avatar';
import { Button } from '@/components/button';
import { Hint } from '@/components/card';
import { FilterChips } from '@/components/filter-chips';
import { Header } from '@/components/header';
import { ItemCard } from '@/components/list';
import { Screen } from '@/components/screen';
import { SearchBar } from '@/components/search-bar';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { useDebounced } from '@/hooks/use-debounced';
import { useListBack } from '@/hooks/use-list-back';
import type { Invoice, PaymentFilter } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { formatDay, formatMoney, formatTime } from '@/lib/format';
import { invoiceChip } from '@/lib/status';
import { useToday } from '@/lib/use-today';
import { useApp, useServerPages } from '@/state/app';

const FILTERS: PaymentFilter[] = ['all', 'not_paid', 'paid'];

export default function Invoices() {
  const { t, i18n } = useTranslation();
  const back = useListBack('invoices');
  const { api, company } = useApp();
  const [search, setSearch] = useState('');
  // The filter lives in the address, so "New, Record a payment" can open the
  // unpaid ones even when this screen is already open.
  const asked = useLocalSearchParams<{ filter?: string }>().filter;
  const filter = FILTERS.find(value => value === asked) ?? 'all';
  const [pages, setPages] = useState(1);
  const term = useDebounced(search.trim());
  const list = useServerPages(['invoices', filter, term], page => api.invoices(term, filter, page), pages);
  const lang = i18n.language;
  const today = useToday(company?.timezone);

  const change = (apply: () => void) => { apply(); setPages(1); };

  return (
    <Screen
      gap={8}
      onRefresh={list.refetch}
      refreshing={list.isRefetching}
      header={
        <Header back={back} title={t('invoices.title')}>
          <SearchBar value={search} onChangeText={value => change(() => setSearch(value))} placeholder={t('invoices.search')} />
          <FilterChips
            options={FILTERS.map(value => ({ value, label: t(`invoices.filters.${value}`) }))}
            value={filter}
            onChange={value => change(() => router.setParams({ filter: value }))}
          />
        </Header>
      }>
      {list.isPending ? (
        <LoadingView rows={5} />
      ) : list.error ? (
        <ErrorView error={list.error} onRetry={() => list.refetch()} />
      ) : list.rows.length === 0 ? (
        <EmptyState icon="receipt-outline" title={t('invoices.empty')} />
      ) : (
        <>
          {list.rows.map(invoice => (
            <InvoiceCard key={invoice.id} invoice={invoice} currency={invoice.currency?.name ?? company?.currency ?? ''} lang={lang} today={today} />
          ))}
          {list.hasMore ? <Button label={t('common.showMore')} variant="plain" loading={list.loadingMore} onPress={() => setPages(n => n + 1)} /> : null}
          {list.moreError ? <Hint danger>{errorText(t, list.moreError)}</Hint> : null}
          <Hint>{list.fromCache ? t('common.savedCopy', { time: formatTime(list.savedAt, lang) }) : t('invoices.owedHint')}</Hint>
        </>
      )}
    </Screen>
  );
}

function InvoiceCard({ invoice, currency, lang, today }: { invoice: Invoice; currency: string; lang: string; today: string }) {
  const { t } = useTranslation();
  const chip = invoiceChip(invoice, today);
  const paid = invoice.payment_state === 'paid';
  const when = paid ? formatDay(invoice.invoice_date, lang) : t('invoices.due', { date: formatDay(invoice.invoice_date_due, lang) });
  const customer = invoice.invoice_partner_display_name ?? invoice.partner?.name ?? invoice.name;
  return (
    <ItemCard
      initials={initials(customer)}
      title={customer}
      subtitle={`${invoice.name} · ${when}`}
      // What is still owed; a paid invoice shows its total (both from the server).
      value={formatMoney(paid ? invoice.amount_total : invoice.amount_residual, currency, lang)}
      chip={{ label: t(`invoices.states.${chip.key}`), tone: chip.tone }}
      onPress={() => router.push(`/invoice/${invoice.id}`)}
    />
  );
}
