import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Card, Hint } from '@/components/card';
import { Figure, Header, HeaderActions, type HeaderAction } from '@/components/header';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { Text } from '@/components/text';
import { useTheme } from '@/hooks/use-theme';
import { call, phoneOf } from '@/lib/call';
import { errorText } from '@/lib/errors';
import { formatDay, formatMoney, formatPercent, formatQuantity, formatTime } from '@/lib/format';
import { lineDiscount, lineGroups } from '@/lib/invoice-lines';
import { sharePdf, viewPdf } from '@/lib/invoice-pdf';
import { RequestError } from '@/lib/session';
import { invoiceChip, stillOwed } from '@/lib/status';
import { useToday } from '@/lib/use-today';
import { useApp, useServerQuery } from '@/state/app';

export default function InvoiceDetail() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { api, access, company, online } = useApp();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const query = useServerQuery(['invoice', id], () => api.invoice(id), { enabled: id > 0 });
  const invoice = query.data?.data.data;
  // Only for the Call button: the invoice itself does not carry the number.
  const partner = invoice?.partner_id ?? 0;
  const customer = useServerQuery(['customer', partner], () => api.customer(partner), { enabled: partner > 0 });
  const lang = i18n.language;
  const today = useToday(company?.timezone);
  // The invoice's own currency, not the company's (lead's review, 2026-12-19).
  const currency = invoice?.currency?.name ?? company?.currency ?? '';
  const money = (value: string | number | null | undefined) => formatMoney(value, currency, lang);
  const [pdfBusy, setPdfBusy] = useState<'view' | 'share'>();
  const [pdfError, setPdfError] = useState<unknown>();
  const back = t('invoices.title');

  if (query.isPending) return <Screen header={<Header back={back} />}><LoadingView /></Screen>;
  if (query.error || !invoice) {
    const gone = !query.error || (query.error instanceof RequestError && query.error.status === 404);
    return (
      <Screen header={<Header back={back} />}>
        {gone ? <EmptyState icon="receipt-outline" title={t('common.notFound')} /> : <ErrorView error={query.error} onRetry={() => query.refetch()} />}
      </Screen>
    );
  }

  const chip = invoiceChip(invoice, today);
  const owed = stillOwed(invoice);
  const groups = lineGroups(invoice.invoice_lines ?? invoice.invoiceLines);
  const phone = phoneOf(customer.data?.data.data);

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

  const actions: HeaderAction[] = [
    { icon: 'document-text-outline', label: t('invoices.viewPdf'), onPress: () => pdf('view'), busy: pdfBusy === 'view', disabled: !online || Boolean(pdfBusy) },
    { icon: 'share-outline', label: t('invoices.share'), onPress: () => pdf('share'), busy: pdfBusy === 'share', disabled: !online || Boolean(pdfBusy) },
    ...(phone ? [{ icon: 'call-outline', label: t('customers.call'), onPress: () => call(phone) } as const] : []),
  ];

  return (
    <Screen
      onRefresh={() => query.refetch()}
      refreshing={query.isRefetching}
      header={
        <Header
          back={back}
          size="record"
          right={<Badge label={t(`invoices.states.${chip.key}`)} tone={chip.tone} />}
          title={invoice.invoice_partner_display_name ?? invoice.partner?.name ?? invoice.name}
          subtitle={`${invoice.name} · ${t('invoices.due', { date: formatDay(invoice.invoice_date_due, lang) })}`}>
          <View style={styles.amounts}>
            <Figure label={owed ? t('invoices.stillOwed') : t('invoices.total')} amount={owed ? invoice.amount_residual : invoice.amount_total} currency={currency} />
            {owed ? <Text size={14} color="onHeaderSoft">{t('invoices.totalOf', { amount: money(invoice.amount_total) })}</Text> : null}
          </View>
          <HeaderActions actions={actions} />
        </Header>
      }
      footer={owed && access.payments ? <Button label={t('invoices.recordPayment')} onPress={() => router.push(`/pay/${invoice.id}`)} /> : undefined}>
      {!online ? <Hint>{t('invoices.pdfOnline')}</Hint> : null}
      {pdfError ? <Notice tone="problem" message={errorText(t, pdfError)} /> : null}

      <Card>
        {groups.length ? <Text size={16} weight={600} accessibilityRole="header">{t('invoices.lines')}</Text> : null}
        {groups.map(group => (
          <View key={group.key}>
            {group.title ? <Text size={14} weight={600} color="textSecondary" accessibilityRole="header" style={styles.groupTitle}>{group.title}</Text> : null}
            {group.notes.map((note, i) => <Text key={i} size={13} color="textSecondary">{note}</Text>)}
            {group.lines.map(line => {
              const discount = lineDiscount(line);
              return (
                <View key={line.id} style={styles.line}>
                  <View style={styles.flex}>
                    <Text weight={500}>{line.product?.name ?? line.name ?? '—'}</Text>
                    <Text size={13} color="textSecondary">
                      {[
                        t('invoices.lineDetail', {
                          quantity: [formatQuantity(line.quantity, lang), line.uom?.name].filter(Boolean).join(' '),
                          price: money(line.price_unit),
                        }),
                        discount ? t('invoices.lineDiscount', { percent: formatPercent(discount, lang) }) : undefined,
                      ].filter(Boolean).join(' · ')}
                    </Text>
                  </View>
                  <Text weight={600} style={styles.value}>{money(line.price_total ?? line.price_subtotal)}</Text>
                </View>
              );
            })}
          </View>
        ))}
        <View style={[styles.total, { backgroundColor: colors.background }, groups.length > 0 && styles.totalAfter]}>
          <Text weight={600}>{t('invoices.total')}</Text>
          <Text weight={600} style={styles.value}>{money(invoice.amount_total)}</Text>
        </View>
      </Card>

      <Hint>{`${t('invoices.invoiceDate')}: ${formatDay(invoice.invoice_date, lang)}`}</Hint>
      {!owed ? <Hint>{t('invoices.fullyPaid')}</Hint> : null}
      {query.data?.fromCache ? <Hint>{t('common.savedCopy', { time: formatTime(query.data.savedAt, lang) })}</Hint> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  amounts: { gap: 6 },
  groupTitle: { marginTop: 10 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 },
  flex: { flex: 1 },
  value: { textAlign: 'right', flexShrink: 0, maxWidth: '48%' },
  total: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14 },
  totalAfter: { marginTop: 8 },
});
