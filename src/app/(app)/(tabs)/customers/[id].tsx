import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { FigureCard } from '@/components/figure-card';
import { List, ListRow } from '@/components/list';
import { PageTitle } from '@/components/page-title';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { errorText } from '@/lib/errors';
import { formatDate, formatMoney, formatTime } from '@/lib/format';
import { useToday } from '@/lib/use-today';
import { invoiceChip } from '@/lib/status';
import { useApp, useServerQuery } from '@/state/app';

export default function CustomerBalance() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { api, company } = useApp();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const customer = useServerQuery(['customer', id], () => api.customer(id), { enabled: id > 0 });
  const balance = useServerQuery(['balance', id], () => api.balance(id), { enabled: id > 0 });
  const invoices = useServerQuery(['customer-invoices', id], () => api.customerInvoices(id), { enabled: id > 0 });
  const lang = i18n.language;
  const person = customer.data?.data.data;
  const figures = balance.data?.data.data;
  const currency = figures?.currency ?? company?.currency ?? '';
  const today = useToday(company?.timezone);
  // Call uses the mobile, else the phone, and hides when both are empty (lead, 13:10).
  const number = person?.mobile?.trim() || person?.phone?.trim();
  const refresh = () => Promise.all([customer.refetch(), balance.refetch(), invoices.refetch()]);

  return (
    <Screen onRefresh={refresh} refreshing={customer.isRefetching || balance.isRefetching || invoices.isRefetching}>
      <PageTitle
        back={t('customers.title')}
        title={person?.name}
        subtitle={person ? [person.city, person.email].filter(Boolean).join(' · ') : undefined}
      />
      {customer.isPending || balance.isPending ? (
        <LoadingView />
      ) : customer.error || balance.error ? (
        <ErrorView message={errorText(t, customer.error ?? balance.error)} onRetry={refresh} />
      ) : figures ? (
        <>
          <FigureCard
            eyebrow={t('customers.owed')}
            value={formatMoney(figures.total_due, currency, lang)}
            pairs={[
              { label: t('customers.overdue'), value: formatMoney(figures.overdue, currency, lang), alert: Number(figures.overdue) > 0 },
              { label: t('customers.oldestDue'), value: formatDate(figures.oldest_due_date, lang) },
            ]}
          />
          <View style={styles.section}>
            <Text style={[styles.heading, { color: colors.text }]} accessibilityRole="header">{t('customers.outstanding')}</Text>
            {invoices.isPending ? (
              <LoadingView />
            ) : invoices.error ? (
              <ErrorView message={errorText(t, invoices.error)} onRetry={() => invoices.refetch()} />
            ) : invoices.data?.data.data.length ? (
              <List>
                {invoices.data.data.data.map(invoice => {
                  const chip = invoiceChip(invoice, today);
                  return (
                    <ListRow
                      key={invoice.id}
                      title={invoice.name}
                      subtitle={t('invoices.due', { date: formatDate(invoice.invoice_date_due, lang) })}
                      value={formatMoney(invoice.amount_residual, invoice.currency?.name ?? currency, lang)}
                      chip={{ label: t(`invoices.states.${chip.key}`), tone: chip.tone }}
                      onPress={() => router.push(`/invoice/${invoice.id}`)}
                    />
                  );
                })}
              </List>
            ) : (
              <EmptyState icon="checkmark-circle-outline" title={t('customers.nothingOwed')} message={t('customers.nothingOwedBody')} />
            )}
          </View>
          {number ? <Button label={t('customers.call')} variant="outline" icon="call-outline" onPress={() => void Linking.openURL(`tel:${number.replace(/[^\d+]/g, '')}`)} /> : null}
          {balance.data?.fromCache ? <Text style={[styles.hint, { color: colors.textMuted }]}>{t('common.savedCopy', { time: formatTime(balance.data.savedAt, lang) })}</Text> : null}
        </>
      ) : (
        <EmptyState icon="person-outline" title={t('common.notFound')} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.sm },
  heading: { fontSize: 15, fontWeight: '800' },
  hint: { fontSize: 12.5, textAlign: 'center' },
});
