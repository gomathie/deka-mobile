import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import { Button } from '@/components/button';
import { List, ListRow } from '@/components/list';
import { PageTitle } from '@/components/page-title';
import { Screen } from '@/components/screen';
import { SearchBar } from '@/components/search-bar';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { useDebounced } from '@/hooks/use-debounced';
import { useListBack } from '@/hooks/use-list-back';
import { useTheme } from '@/hooks/use-theme';
import { errorText } from '@/lib/errors';
import { formatTime } from '@/lib/format';
import { useApp, useServerPages } from '@/state/app';

export default function Customers() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const back = useListBack('customers');
  const { api } = useApp();
  const [search, setSearch] = useState('');
  const [pages, setPages] = useState(1);
  const term = useDebounced(search.trim());
  const list = useServerPages(['customers', term], page => api.customers(term, page), pages);

  return (
    <Screen onRefresh={list.refetch} refreshing={list.isRefetching}>
      <PageTitle back={back} title={t('customers.title')} subtitle={t('customers.subtitle')} />
      <SearchBar value={search} onChangeText={value => { setSearch(value); setPages(1); }} placeholder={t('customers.search')} />
      {list.isPending ? (
        <LoadingView />
      ) : list.error ? (
        <ErrorView message={errorText(t, list.error)} onRetry={() => list.refetch()} />
      ) : list.rows.length === 0 ? (
        <EmptyState icon="people-outline" title={t('customers.empty')} />
      ) : (
        <>
          <List>
            {list.rows.map(customer => (
              <ListRow
                key={customer.id}
                icon="person-outline"
                title={customer.name}
                subtitle={[customer.city, customer.email].filter(Boolean).join(' · ') || undefined}
                onPress={() => router.push(`/customers/${customer.id}`)}
              />
            ))}
          </List>
          {list.hasMore ? <Button label={t('common.showMore')} variant="outline" loading={list.loadingMore} onPress={() => setPages(n => n + 1)} /> : null}
          {list.fromCache ? <Text style={[styles.hint, { color: colors.textMuted }]}>{t('common.savedCopy', { time: formatTime(list.savedAt, i18n.language) })}</Text> : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ hint: { fontSize: 12.5, textAlign: 'center' } });
