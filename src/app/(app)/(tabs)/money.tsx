import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Hint } from '@/components/card';
import { Header } from '@/components/header';
import { ItemCard } from '@/components/list';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { useListBack } from '@/hooks/use-list-back';
import { formatMoney, formatTime } from '@/lib/format';
import { when } from '@/lib/when';
import { useToday } from '@/lib/use-today';
import { useApp, useServerQuery } from '@/state/app';

const STATE_TONE = { held: 'sand', handed_over: 'good' } as const;

// Security's duty (plan 13, A-GF-4): the money held at the gate, also from
// earlier days, until the office counts it at handover. It is a record, not a
// payment. The phone adds nothing up: the total held is the server's `meta.total_held`
// (lead, §8a confirmed).
export default function Money() {
  const { t, i18n } = useTranslation();
  const back = useListBack('money');
  const { api, company, outbox } = useApp();
  const today = useToday(company?.timezone);
  const query = useServerQuery(['gate-collections'], api.gateCollections);
  const lang = i18n.language;
  const rows = query.data?.data.data ?? [];
  const totalHeld = query.data?.data.totalHeld;
  const waiting = outbox.filter(item => item.kind === 'gate_collection' && item.state === 'waiting').length;

  return (
    <Screen
      gap={10}
      onRefresh={() => query.refetch()}
      refreshing={query.isRefetching}
      header={<Header back={back} title={t('gate.money.title')} subtitle={t('gate.money.subtitle')} />}>
      {waiting ? <Notice tone="waiting" message={t('gate.money.waiting', { count: waiting })} /> : null}
      <Button label={t('gate.money.record')} icon="add" onPress={() => router.push('/gate/money')} />
      {query.isPending ? (
        <LoadingView />
      ) : query.error ? (
        <ErrorView error={query.error} onRetry={() => query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon="cash-outline" title={t('gate.money.empty')} message={t('gate.money.emptyBody')} />
      ) : (
        <>
          {totalHeld != null ? <Notice tone="sand" icon="wallet-outline" message={t('gate.money.totalHeld', { amount: formatMoney(totalHeld, company?.currency ?? '', lang) })} /> : null}
          {rows.map(row => (
            <ItemCard
              key={row.id}
              icon="cash-outline"
              tone={row.state === 'handed_over' ? 'good' : 'sand'}
              title={row.collected_by_name ?? t(`gate.method.${row.method}`)}
              subtitle={[row.collected_by_name ? t(`gate.method.${row.method}`) : null, row.reference, when(row.collected_at, lang, today, t('common.today')), row.source === 'reported_by_phone' ? t('gate.money.byPhone') : null].filter(Boolean).join(' · ')}
              value={formatMoney(row.amount, row.currency ?? company?.currency ?? '', lang)}
              chip={{ label: t(`gate.money.states.${row.state}`), tone: STATE_TONE[row.state] ?? 'sand' }}
            />
          ))}
          {query.data?.fromCache ? <Hint>{t('common.savedCopy', { time: formatTime(query.data.savedAt, lang) })}</Hint> : null}
        </>
      )}
    </Screen>
  );
}
