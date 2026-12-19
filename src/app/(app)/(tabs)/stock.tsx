import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Hint } from '@/components/card';
import { Header } from '@/components/header';
import { List, ListRow } from '@/components/list';
import { Screen } from '@/components/screen';
import { SearchBar } from '@/components/search-bar';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { useDebounced } from '@/hooks/use-debounced';
import { useListBack } from '@/hooks/use-list-back';
import { formatTime } from '@/lib/format';
import { useApp, useServerQuery } from '@/state/app';

export default function Stock() {
  const { t, i18n } = useTranslation();
  const back = useListBack('stock');
  const { api } = useApp();
  const [search, setSearch] = useState('');
  const term = useDebounced(search.trim());
  const list = useServerQuery(['products', term], () => api.searchProducts(term));
  const rows = list.data?.data.data ?? [];

  return (
    <Screen
      onRefresh={() => list.refetch()}
      refreshing={list.isRefetching}
      header={
        <Header back={back} title={t('stock.title')} subtitle={t('stock.subtitle')}>
          <SearchBar
            value={search}
            onChangeText={setSearch}
            placeholder={t('stock.search')}
            action={{ icon: 'barcode-outline', label: t('stock.scan'), onPress: () => router.push('/scan') }}
          />
        </Header>
      }>
      {list.isPending ? (
        <LoadingView rows={5} />
      ) : list.error ? (
        <ErrorView error={list.error} onRetry={() => list.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon="cube-outline" title={t('stock.empty')} message={t('stock.hint')} />
      ) : (
        <>
          <List>
            {rows.map(product => (
              <ListRow
                key={product.id}
                icon="cube-outline"
                tone="neutral"
                title={product.name}
                subtitle={[product.reference, product.uom?.name].filter(Boolean).join(' · ') || undefined}
                onPress={() => router.push(`/product/${product.id}`)}
              />
            ))}
          </List>
          {list.data?.fromCache ? <Hint>{t('common.savedCopy', { time: formatTime(list.data.savedAt, i18n.language) })}</Hint> : null}
        </>
      )}
    </Screen>
  );
}
