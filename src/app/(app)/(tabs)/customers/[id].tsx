import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { Heading, Hint } from '@/components/card';
import { Figure, Header, HeaderFacts } from '@/components/header';
import { Ionicons } from '@/components/icon';
import { ItemCard } from '@/components/list';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { Text } from '@/components/text';
import { TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { call, phoneOf } from '@/lib/call';
import { errorText } from '@/lib/errors';
import { formatDate, formatDay, formatMoney, formatTime } from '@/lib/format';
import { invoiceChip } from '@/lib/status';
import { useToday } from '@/lib/use-today';
import { useApp, useServerPages, useServerQuery } from '@/state/app';

export default function CustomerBalance() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { api, company } = useApp();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const customer = useServerQuery(['customer', id], () => api.customer(id), { enabled: id > 0 });
  const balance = useServerQuery(['balance', id], () => api.balance(id), { enabled: id > 0 });
  const [pages, setPages] = useState(1);
  const invoices = useServerPages(['customer-invoices', id], page => api.customerInvoices(id, page), pages, { enabled: id > 0 });
  const lang = i18n.language;
  const person = customer.data?.data.data;
  const figures = balance.data?.data.data;
  const currency = figures?.currency ?? company?.currency ?? '';
  const today = useToday(company?.timezone);
  const number = phoneOf(person);
  const refresh = () => Promise.all([customer.refetch(), balance.refetch(), invoices.refetch()]);

  return (
    <Screen
      gap={8}
      onRefresh={refresh}
      refreshing={customer.isRefetching || balance.isRefetching || invoices.isRefetching}
      header={
        <Header
          back={t('customers.title')}
          size="record"
          title={person?.name}
          subtitle={person ? [person.city, person.email].filter(Boolean).join(' · ') : undefined}
          right={number ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t('customers.call')} onPress={() => call(number)} style={({ pressed }) => [styles.call, { backgroundColor: colors.accent }, pressed && styles.pressed]}>
              <Ionicons name="call-outline" size={19} color={colors.onAccent} />
              <Text weight={600} color="onAccent">{t('customers.call')}</Text>
            </Pressable>
          ) : undefined}>
          {figures ? (
            <>
              <Figure label={t('customers.owed')} amount={figures.total_due} currency={currency} />
              <HeaderFacts
                facts={[
                  { label: t('customers.overdue'), value: formatMoney(figures.overdue, currency, lang), problem: Number(figures.overdue) > 0 },
                  { label: t('customers.oldestDue'), value: formatDate(figures.oldest_due_date, lang) },
                ]}
              />
            </>
          ) : null}
        </Header>
      }>
      {customer.isPending || balance.isPending ? (
        <LoadingView />
      ) : customer.error || balance.error ? (
        <ErrorView error={customer.error ?? balance.error} onRetry={refresh} />
      ) : !figures ? (
        <EmptyState icon="person-outline" title={t('common.notFound')} />
      ) : (
        <>
          <Heading>{t('customers.outstanding')}</Heading>
          {invoices.isPending ? (
            <LoadingView rows={2} />
          ) : invoices.error ? (
            <ErrorView error={invoices.error} onRetry={() => invoices.refetch()} />
          ) : invoices.rows.length ? (
            invoices.rows.map(invoice => {
              const chip = invoiceChip(invoice, today);
              return (
                <ItemCard
                  key={invoice.id}
                  icon="receipt-outline"
                  tone={chip.tone}
                  title={invoice.name}
                  subtitle={t('invoices.due', { date: formatDay(invoice.invoice_date_due, lang) })}
                  value={formatMoney(invoice.amount_residual, invoice.currency?.name ?? currency, lang)}
                  chip={{ label: t(`invoices.states.${chip.key}`), tone: chip.tone }}
                  onPress={() => router.push(`/invoice/${invoice.id}`)}
                />
              );
            })
          ) : (
            <EmptyState icon="checkmark" tone="good" title={t('customers.nothingOwed')} message={t('customers.nothingOwedBody')} />
          )}
          {invoices.hasMore ? <Button label={t('common.showMore')} variant="plain" loading={invoices.loadingMore} onPress={() => setPages(n => n + 1)} /> : null}
          {invoices.moreError ? <Hint danger>{errorText(t, invoices.moreError)}</Hint> : null}
          {balance.data?.fromCache ? <Hint>{t('common.savedCopy', { time: formatTime(balance.data.savedAt, lang) })}</Hint> : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  call: { minHeight: TouchTarget, borderRadius: 22, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 8 },
  pressed: { opacity: 0.8 },
});
