import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import { Button } from '@/components/button';
import { FilterChips } from '@/components/filter-chips';
import { List, ListRow } from '@/components/list';
import { PageTitle } from '@/components/page-title';
import { Screen } from '@/components/screen';
import { SearchBar } from '@/components/search-bar';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { useDebounced } from '@/hooks/use-debounced';
import { useListBack } from '@/hooks/use-list-back';
import { useTheme } from '@/hooks/use-theme';
import type { Invoice, PaymentFilter } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { formatDate, formatMoney, formatTime } from '@/lib/format';
import { useToday } from '@/lib/use-today';
import { invoiceChip } from '@/lib/status';
import { useApp, useServerPages } from '@/state/app';

const FILTERS: PaymentFilter[] = ['all', 'not_paid', 'paid'];

export default function Invoices() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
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
    <Screen onRefresh={list.refetch} refreshing={list.isRefetching}>
      <PageTitle back={back} title={t('invoices.title')} subtitle={t('invoices.subtitle')} />
      <SearchBar value={search} onChangeText={value => change(() => setSearch(value))} placeholder={t('invoices.search')} />
      <FilterChips
        options={FILTERS.map(value => ({ value, label: t(`invoices.filters.${value}`) }))}
        value={filter}
        onChange={value => change(() => router.setParams({ filter: value }))}
      />
      {list.isPending ? (
        <LoadingView />
      ) : list.error ? (
        <ErrorView message={errorText(t, list.error)} onRetry={() => list.refetch()} />
      ) : list.rows.length === 0 ? (
        <EmptyState icon="receipt-outline" title={t('invoices.empty')} />
      ) : (
        <>
          <List>
            {list.rows.map(invoice => (
              <InvoiceRow key={invoice.id} invoice={invoice} currency={invoice.currency?.name ?? company?.currency ?? ''} lang={lang} today={today} />
            ))}
          </List>
          {list.hasMore ? <Button label={t('common.showMore')} variant="outline" loading={list.loadingMore} onPress={() => setPages(n => n + 1)} /> : null}
          {list.moreError ? <Text style={[styles.hint, { color: colors.danger }]}>{errorText(t, list.moreError)}</Text> : null}
          <Text style={[styles.hint, { color: colors.textMuted }]}>
            {list.fromCache ? t('common.savedCopy', { time: formatTime(list.savedAt, lang) }) : t('invoices.owedHint')}
          </Text>
        </>
      )}
    </Screen>
  );
}

function InvoiceRow({ invoice, currency, lang, today }: { invoice: Invoice; currency: string; lang: string; today: string }) {
  const { t } = useTranslation();
  const chip = invoiceChip(invoice, today);
  const paid = invoice.payment_state === 'paid';
  const when = paid ? formatDate(invoice.invoice_date, lang) : t('invoices.due', { date: formatDate(invoice.invoice_date_due, lang) });
  return (
    <ListRow
      title={invoice.invoice_partner_display_name ?? invoice.partner?.name ?? invoice.name}
      subtitle={`${invoice.name} · ${when}`}
      // What is still owed; a paid invoice shows its total (both from the server).
      value={formatMoney(paid ? invoice.amount_total : invoice.amount_residual, currency, lang)}
      chip={{ label: t(`invoices.states.${chip.key}`), tone: chip.tone }}
      onPress={() => router.push(`/invoice/${invoice.id}`)}
    />
  );
}

const styles = StyleSheet.create({
  hint: { fontSize: 12.5, textAlign: 'center' },
});
