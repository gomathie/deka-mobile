import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { initials } from '@/components/avatar';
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

export default function Customers() {
  const { t, i18n } = useTranslation();
  const back = useListBack('customers');
  const { api } = useApp();
  const [search, setSearch] = useState('');
  const [pages, setPages] = useState(1);
  const term = useDebounced(search.trim());
  const list = useServerPages(['customers', term], page => api.customers(term, page), pages);

  return (
    <Screen
      onRefresh={list.refetch}
      refreshing={list.isRefetching}
      header={
        <Header back={back} title={t('customers.title')} subtitle={t('customers.subtitle')}>
          <SearchBar value={search} onChangeText={value => { setSearch(value); setPages(1); }} placeholder={t('customers.search')} />
        </Header>
      }>
      {list.isPending ? (
        <LoadingView rows={5} />
      ) : list.error ? (
        <ErrorView error={list.error} onRetry={() => list.refetch()} />
      ) : list.rows.length === 0 ? (
        <EmptyState icon="people-outline" title={t('customers.empty')} />
      ) : (
        <>
          <List>
            {list.rows.map(customer => (
              <ListRow
                key={customer.id}
                initials={initials(customer.name)}
                title={customer.name}
                subtitle={[customer.city, customer.email].filter(Boolean).join(' · ') || undefined}
                onPress={() => router.push(`/customers/${customer.id}`)}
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
