import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Hint } from '@/components/card';
import { FilterChips } from '@/components/filter-chips';
import { Header } from '@/components/header';
import type { IconName } from '@/components/icon';
import { ItemCard } from '@/components/list';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { useListBack } from '@/hooks/use-list-back';
import { TRANSFER_KINDS, type TransferKind } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { formatTime, localDate } from '@/lib/format';
import { transferPlaces, when } from '@/lib/when';
import { useApp, useServerPages } from '@/state/app';

const ICONS: Record<TransferKind, IconName> = { receipts: 'arrow-down', deliveries: 'arrow-up', 'internal-transfers': 'swap-horizontal' };

export default function Transfers() {
  const { t, i18n } = useTranslation();
  const back = useListBack('transfers');
  const { api } = useApp();
  const [kind, setKind] = useState<TransferKind>('receipts');
  const [pages, setPages] = useState(1);
  const list = useServerPages(['transfers', kind], page => api.transfers(kind, page), pages);
  const lang = i18n.language;
  const today = localDate();

  return (
    <Screen
      gap={8}
      onRefresh={list.refetch}
      refreshing={list.isRefetching}
      header={
        <Header back={back} title={t('transfers.title')} subtitle={t('transfers.subtitle')}>
          <FilterChips
            options={TRANSFER_KINDS.map(value => ({ value, label: t(`transfers.kinds.${value}`) }))}
            value={kind}
            onChange={value => { setKind(value as TransferKind); setPages(1); }}
          />
        </Header>
      }>
      {list.isPending ? (
        <LoadingView />
      ) : list.error ? (
        <ErrorView error={list.error} onRetry={() => list.refetch()} />
      ) : list.rows.length === 0 ? (
        <EmptyState icon="checkmark" tone="good" title={t('transfers.empty')} message={t('transfers.emptyBody')} />
      ) : (
        <>
          {list.rows.map(transfer => (
            <ItemCard
              key={transfer.id}
              icon={ICONS[kind]}
              title={transfer.name}
              subtitle={[transferPlaces(transfer), when(transfer.scheduled_at, lang, today, t('common.today'))].filter(Boolean).join(' · ')}
              chip={{ label: t('transfers.ready'), tone: 'good' }}
              onPress={() => router.push(`/transfer/${kind}/${transfer.id}`)}
            />
          ))}
          {list.hasMore ? <Button label={t('common.showMore')} variant="plain" loading={list.loadingMore} onPress={() => setPages(n => n + 1)} /> : null}
          {list.moreError ? <Hint danger>{errorText(t, list.moreError)}</Hint> : null}
          {list.fromCache ? <Hint>{t('common.savedCopy', { time: formatTime(list.savedAt, lang) })}</Hint> : null}
        </>
      )}
    </Screen>
  );
}
