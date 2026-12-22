import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Header } from '@/components/header';
import { ItemCard } from '@/components/list';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { useListBack } from '@/hooks/use-list-back';
import type { Booking } from '@/lib/api';
import { bookingTone, IN_USE, UPCOMING } from '@/lib/booking';
import { formatDay, formatTime } from '@/lib/format';
import { useApp, useServerQuery } from '@/state/app';

type View = 'upcoming' | 'in_use' | 'past' | 'review';

// Fleet booking (lead's contract, 2026-12-22): my bookings in three lists,
// and for a booking manager the requests waiting for a decision. The server
// decides who may see what; the phone only hides the review list.
export default function Bookings() {
  const { t, i18n } = useTranslation();
  const back = useListBack('bookings');
  const { api, access } = useApp();
  const lang = i18n.language;
  const reviewer = access.fleet_booking_review === true;
  const [view, setView] = useState<View>('upcoming');
  const mine = useServerQuery(['bookings', 'mine'], () => api.bookings('mine'));
  const review = useServerQuery(['bookings', 'review'], () => api.bookings('review'), { enabled: reviewer });
  const query = view === 'review' ? review : mine;
  const all = query.data?.data.data ?? [];
  const rows = view === 'review' ? all
    : all.filter(b => (view === 'upcoming' ? UPCOMING.includes(b.state) : view === 'in_use' ? IN_USE.includes(b.state) : !UPCOMING.includes(b.state) && !IN_USE.includes(b.state)));

  const when = (b: Booking) => t('booking.window', { from: `${formatDay(b.starts_at, lang)} ${formatTime(b.starts_at, lang)}`, until: formatTime(b.ends_at, lang) });

  return (
    <Screen
      gap={10}
      onRefresh={() => query.refetch()}
      refreshing={query.isRefetching}
      header={<Header back={back} title={t('booking.title')} />}>
      <Button label={t('booking.new')} icon="add" onPress={() => router.push('/booking/new')} />
      <Segmented
        label={t('booking.show')}
        options={[
          { value: 'upcoming', label: t('booking.upcoming'), tone: 'neutral' },
          { value: 'in_use', label: t('booking.inUse'), tone: 'neutral' },
          { value: 'past', label: t('booking.past'), tone: 'neutral' },
          ...(reviewer ? [{ value: 'review' as const, label: t('booking.review'), tone: 'neutral' as const }] : []),
        ]}
        value={view}
        onChange={value => setView(value as View)}
      />
      {query.isPending ? (
        <LoadingView />
      ) : query.error ? (
        <ErrorView error={query.error} onRetry={() => query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon="car-outline" title={view === 'review' ? t('booking.noRequests') : t('booking.empty')} message={view === 'review' ? undefined : t('booking.emptyBody')} />
      ) : (
        rows.map(b => (
          <ItemCard
            key={b.id}
            icon="car-outline"
            title={b.vehicle ? `${b.vehicle.name} · ${b.vehicle.registration}` : b.vehicle_type?.name ?? b.purpose_label}
            subtitle={[when(b), view === 'review' ? b.requester.name : b.purpose_label].join(' · ')}
            chip={{ label: b.state_label, tone: bookingTone(b.state) }}
            onPress={() => router.push({ pathname: '/booking/[id]', params: { id: String(b.id) } })}
          />
        ))
      )}
    </Screen>
  );
}
