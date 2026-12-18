import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { FigureCard } from '@/components/figure-card';
import { List, ListRow } from '@/components/list';
import { Notice } from '@/components/notice';
import { PageTitle } from '@/components/page-title';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { errorText } from '@/lib/errors';
import { sharePdf, viewPdf } from '@/lib/invoice-pdf';
import { formatDate, formatMoney, formatPercent, formatQuantity, formatTime } from '@/lib/format';
import { useToday } from '@/lib/use-today';
import { lineDiscount, lineGroups } from '@/lib/invoice-lines';
import { RequestError } from '@/lib/session';
import { invoiceChip, stillOwed } from '@/lib/status';
import { useApp, useServerQuery } from '@/state/app';

export default function InvoiceDetail() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { api, access, company, online } = useApp();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const query = useServerQuery(['invoice', id], () => api.invoice(id), { enabled: id > 0 });
  const invoice = query.data?.data.data;
  const lang = i18n.language;
  const today = useToday(company?.timezone);
  const currency = invoice?.currency?.name ?? company?.currency ?? '';
  const money = (value: string | number | null | undefined) => formatMoney(value, currency, lang);
  const [pdfBusy, setPdfBusy] = useState<'view' | 'share'>();
  const [pdfError, setPdfError] = useState<unknown>();

  if (query.isPending) return <Screen><PageTitle back={t('invoices.title')} /><LoadingView /></Screen>;
  if (query.error || !invoice) {
    const gone = query.error instanceof RequestError && query.error.status === 404;
    return (
      <Screen>
        <PageTitle back={t('invoices.title')} />
        {gone || !query.error ? <EmptyState icon="receipt-outline" title={t('common.notFound')} /> : <ErrorView message={errorText(t, query.error)} onRetry={() => query.refetch()} />}
      </Screen>
    );
  }

  const chip = invoiceChip(invoice, today);
  const owed = stillOwed(invoice);
  const groups = lineGroups(invoice.invoice_lines);

  // The PDF is fetched fresh each time and never kept offline (see invoice-pdf.ts).
  async function pdf(action: 'view' | 'share') {
    setPdfBusy(action);
    setPdfError(undefined);
    try {
      const bytes = await api.invoicePdf(id);
      const name = invoice?.name ?? String(id);
      await (action === 'view' ? viewPdf(bytes, name) : sharePdf(bytes, name));
    } catch (failure) {
      setPdfError(failure);
    } finally {
      setPdfBusy(undefined);
    }
  }

  return (
    <Screen
      onRefresh={() => query.refetch()}
      refreshing={query.isRefetching}
      footer={owed && access.payments ? (
        <Button label={t('invoices.recordPayment')} icon="wallet-outline" onPress={() => router.push(`/pay/${invoice.id}`)} />
      ) : undefined}>
      <PageTitle back={t('invoices.title')} />
      <FigureCard
        eyebrow={owed ? t('invoices.amountDue') : t('invoices.total')}
        value={money(owed ? invoice.amount_residual : invoice.amount_total)}
        sub={`${invoice.name} · ${invoice.invoice_partner_display_name ?? invoice.partner?.name ?? ''}`}
        chip={<Badge label={t(`invoices.states.${chip.key}`)} tone={chip.tone} />}
        pairs={[
          { label: t('invoices.invoiceDate'), value: formatDate(invoice.invoice_date, lang) },
          { label: t('invoices.dueDate'), value: formatDate(invoice.invoice_date_due, lang), alert: chip.key === 'overdue' },
        ]}
      />

      {groups.length ? (
        <View style={styles.section}>
          <Text style={[styles.heading, { color: colors.text }]} accessibilityRole="header">{t('invoices.lines')}</Text>
          {groups.map(group => (
            <View key={group.key} style={styles.group}>
              {group.title ? <Text style={[styles.groupTitle, { color: colors.textSecondary }]} accessibilityRole="header">{group.title}</Text> : null}
              {group.notes.map((note, i) => <Text key={i} style={[styles.lineNote, { color: colors.textMuted }]}>{note}</Text>)}
              {group.lines.length ? (
                <List>
                  {group.lines.map(line => {
                    const discount = lineDiscount(line);
                    return (
                      <ListRow
                        key={line.id}
                        title={line.product?.name ?? line.name ?? '—'}
                        subtitle={[
                          t('invoices.lineDetail', {
                            quantity: [formatQuantity(line.quantity, lang), line.uom?.name].filter(Boolean).join(' '),
                            price: money(line.price_unit),
                          }),
                          discount ? t('invoices.lineDiscount', { percent: formatPercent(discount, lang) }) : undefined,
                        ].filter(Boolean).join(' · ')}
                        value={money(line.price_total ?? line.price_subtotal)}
                      />
                    );
                  })}
                </List>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}

      <Card style={styles.totals}>
        <View style={styles.totalRow}>
          <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>{t('invoices.total')}</Text>
          <Text style={[styles.totalValue, { color: colors.text }]}>{money(invoice.amount_total)}</Text>
        </View>
        <View style={styles.totalRow}>
          <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>{t('invoices.stillOwed')}</Text>
          <Text style={[styles.totalValue, { color: colors.text }]}>{money(invoice.amount_residual)}</Text>
        </View>
      </Card>

      <View style={styles.pdfRow}>
        <View style={styles.flex}>
          <Button label={t('invoices.viewPdf')} icon="document-text-outline" variant="outline" onPress={() => pdf('view')} loading={pdfBusy === 'view'} disabled={!online || Boolean(pdfBusy)} />
        </View>
        <View style={styles.flex}>
          <Button label={t('invoices.share')} icon="share-outline" variant="outline" onPress={() => pdf('share')} loading={pdfBusy === 'share'} disabled={!online || Boolean(pdfBusy)} />
        </View>
      </View>
      {!online ? <Text style={[styles.note, { color: colors.textMuted }]}>{t('invoices.pdfOnline')}</Text> : null}
      {pdfError ? <Notice tone="danger" message={errorText(t, pdfError)} /> : null}

      {!owed ? <Text style={[styles.note, { color: colors.textMuted }]}>{t('invoices.fullyPaid')}</Text> : null}
      {query.data?.fromCache ? <Text style={[styles.note, { color: colors.textMuted }]}>{t('common.savedCopy', { time: formatTime(query.data.savedAt, lang) })}</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.sm },
  heading: { fontSize: 15, fontWeight: '800' },
  group: { gap: Spacing.xs },
  groupTitle: { fontSize: 13, fontWeight: '700', marginTop: Spacing.xs },
  lineNote: { fontSize: 12.5, lineHeight: 18 },
  totals: { gap: Spacing.sm, paddingVertical: Spacing.md },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalLabel: { fontSize: 13.5 },
  totalValue: { fontSize: 14.5, fontWeight: '800', fontVariant: ['tabular-nums'] },
  note: { fontSize: 12.5, textAlign: 'center' },
  pdfRow: { flexDirection: 'row', gap: Spacing.sm },
  flex: { flex: 1 },
});
