import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Hint } from '@/components/card';
import { Header } from '@/components/header';
import { ItemCard } from '@/components/list';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { useListBack } from '@/hooks/use-list-back';
import { DRIVER_KINDS, tripStateTone } from '@/lib/driver';
import { formatDate, formatTime } from '@/lib/format';
import { useToday } from '@/lib/use-today';
import { useApp, useServerQuery } from '@/state/app';

// The driver's duty (plan M3, unparked by the owner 2026-12-22): today's
// trips from the server, in its order. The counts are the server's; the
// phone adds nothing up. A saved copy shows when there is no network.
export default function Trips() {
  const { t, i18n } = useTranslation();
  const back = useListBack('trips');
  const { api, company, outbox } = useApp();
  const today = useToday(company?.timezone);
  const query = useServerQuery(['trips', today], () => api.trips(today));
  const lang = i18n.language;
  const trips = query.data?.data.data ?? [];
  const waiting = outbox.filter(item => DRIVER_KINDS.includes(item.kind) && item.state === 'waiting').length;

  return (
    <Screen
      gap={10}
      onRefresh={() => query.refetch()}
      refreshing={query.isRefetching}
      header={<Header back={back} title={t('driver.title')} subtitle={formatDate(today, lang)} />}>
      {waiting ? <Notice tone="waiting" message={t('driver.waitingCount', { count: waiting })} /> : null}
      {query.isPending ? (
        <LoadingView />
      ) : query.error ? (
        <ErrorView error={query.error} onRetry={() => query.refetch()} />
      ) : trips.length === 0 ? (
        <EmptyState icon="navigate-outline" title={t('driver.empty')} message={t('driver.emptyBody')} />
      ) : (
        <>
          {trips.map(trip => (
            <ItemCard
              key={trip.id}
              icon="navigate-outline"
              title={trip.name}
              subtitle={[trip.vehicle?.registration, t('driver.stops', { done: trip.stops_done, total: trip.stops_total })].filter(Boolean).join(' · ')}
              chip={{ label: t(`driver.states.${trip.state}`), tone: tripStateTone(trip.state) }}
              onPress={() => router.push({ pathname: '/trip/[id]', params: { id: String(trip.id) } })}
            />
          ))}
          {query.data?.fromCache ? <Hint>{t('common.savedCopy', { time: formatTime(query.data.savedAt, lang) })}</Hint> : null}
        </>
      )}
    </Screen>
  );
}
