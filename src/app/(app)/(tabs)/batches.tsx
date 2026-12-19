import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Hint } from '@/components/card';
import { Header } from '@/components/header';
import { ItemCard } from '@/components/list';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { useListBack } from '@/hooks/use-list-back';
import { errorText } from '@/lib/errors';
import { formatTime } from '@/lib/format';
import { useApp, useServerPages } from '@/state/app';

export default function Batches() {
  const { t, i18n } = useTranslation();
  const back = useListBack('batches');
  const { api } = useApp();
  const [pages, setPages] = useState(1);
  const list = useServerPages(['batches'], api.batches, pages);

  return (
    <Screen
      gap={8}
      onRefresh={list.refetch}
      refreshing={list.isRefetching}
      header={<Header back={back} title={t('batches.title')} subtitle={t('batches.subtitle')} />}>
      {list.isPending ? (
        <LoadingView />
      ) : list.error ? (
        <ErrorView error={list.error} onRetry={() => list.refetch()} />
      ) : list.rows.length === 0 ? (
        <EmptyState icon="checkmark" tone="good" title={t('batches.empty')} message={t('batches.emptyBody')} />
      ) : (
        <>
          {list.rows.map(({ lot }) => (
            <ItemCard
              key={lot.id}
              icon="flask-outline"
              title={lot.name}
              subtitle={lot.product ?? undefined}
              chip={{ label: t('batches.waiting'), tone: 'sand' }}
              onPress={() => router.push(`/batch/${lot.id}`)}
            />
          ))}
          {list.hasMore ? <Button label={t('common.showMore')} variant="plain" loading={list.loadingMore} onPress={() => setPages(n => n + 1)} /> : null}
          {list.moreError ? <Hint danger>{errorText(t, list.moreError)}</Hint> : null}
          {list.fromCache ? <Hint>{t('common.savedCopy', { time: formatTime(list.savedAt, i18n.language) })}</Hint> : null}
        </>
      )}
    </Screen>
  );
}
