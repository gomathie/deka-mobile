import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { initials } from '@/components/avatar';
import { Button } from '@/components/button';
import { Hint } from '@/components/card';
import { Header } from '@/components/header';
import { ItemCard } from '@/components/list';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { Text } from '@/components/text';
import { useListBack } from '@/hooks/use-list-back';
import { formatDate, formatQuantity, formatTime } from '@/lib/format';
import { useToday } from '@/lib/use-today';
import { useApp, useServerQuery } from '@/state/app';

// The loader's duty (plan 13, Route A and B): paid sales ready to load, and a
// load without invoice. Every figure is the server's; the phone counts nothing.
export default function Loading() {
  const { t, i18n } = useTranslation();
  const back = useListBack('loading');
  const { api, company, outbox } = useApp();
  const today = useToday(company?.timezone);
  const query = useServerQuery(['gate-sales'], api.gateSalesToLoad);
  const lang = i18n.language;
  const sales = query.data?.data.data ?? [];
  const waiting = outbox.filter(item => item.kind === 'gate_load' && item.state === 'waiting').length;

  return (
    <Screen
      gap={10}
      onRefresh={() => query.refetch()}
      refreshing={query.isRefetching}
      header={<Header back={back} title={t('gate.loading.title')} subtitle={formatDate(today, lang)} />}>
      {waiting ? <Notice tone="waiting" message={t('gate.loading.waiting', { count: waiting })} /> : null}
      <Button label={t('gate.loading.free')} icon="bus-outline" onPress={() => router.push('/gate/load')} />
      <Text size={17} weight={600} accessibilityRole="header">{t('gate.loading.ready')}</Text>
      {query.isPending ? (
        <LoadingView />
      ) : query.error ? (
        <ErrorView error={query.error} onRetry={() => query.refetch()} />
      ) : sales.length === 0 ? (
        <EmptyState icon="bus-outline" title={t('gate.loading.empty')} message={t('gate.loading.emptyBody')} />
      ) : (
        <>
          {sales.map(sale => (
            <ItemCard
              key={sale.id}
              initials={initials(sale.customer?.name ?? t('gate.walkIn'))}
              title={sale.customer?.name ?? t('gate.walkIn')}
              subtitle={[sale.invoice?.name, t('gate.loading.bags', { paid: formatQuantity(sale.bags_paid, lang), loaded: formatQuantity(sale.bags_loaded, lang) })].filter(Boolean).join(' · ')}
              chip={sale.payment === 'credit' ? { label: t('gate.credit'), tone: 'neutral' } : { label: t('gate.paid'), tone: 'good' }}
              onPress={() => router.push({ pathname: '/gate/sale/[id]', params: { id: String(sale.id) } })}
            />
          ))}
          {query.data?.fromCache ? <Hint>{t('common.savedCopy', { time: formatTime(query.data.savedAt, lang) })}</Hint> : null}
        </>
      )}
    </Screen>
  );
}
