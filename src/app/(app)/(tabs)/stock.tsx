import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Hint } from '@/components/card';
import { Header } from '@/components/header';
import { List, ListRow } from '@/components/list';
import { Screen } from '@/components/screen';
import { SearchBar } from '@/components/search-bar';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { useDebounced } from '@/hooks/use-debounced';
import { useListBack } from '@/hooks/use-list-back';
import { errorText } from '@/lib/errors';
import { formatTime } from '@/lib/format';
import { useApp, useServerPages } from '@/state/app';

export default function Stock() {
  const { t, i18n } = useTranslation();
  const back = useListBack('stock');
  const { api } = useApp();
  const [search, setSearch] = useState('');
  const term = useDebounced(search.trim());
  const [pages, setPages] = useState(1);
  const list = useServerPages(['products', term], page => api.searchProducts(term, page), pages);
  const rows = list.rows;

  return (
    <Screen
      onRefresh={list.refetch}
      refreshing={list.isRefetching}
      header={
        <Header back={back} title={t('stock.title')} subtitle={t('stock.subtitle')}>
          <SearchBar
            value={search}
            onChangeText={value => { setSearch(value); setPages(1); }}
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
          {list.hasMore ? <Button label={t('common.showMore')} variant="plain" loading={list.loadingMore} onPress={() => setPages(n => n + 1)} /> : null}
          {list.moreError ? <Hint danger>{errorText(t, list.moreError)}</Hint> : null}
          {list.fromCache ? <Hint>{t('common.savedCopy', { time: formatTime(list.savedAt, i18n.language) })}</Hint> : null}
        </>
      )}
    </Screen>
  );
}
