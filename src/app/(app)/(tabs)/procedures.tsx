import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import { FilterChips } from '@/components/filter-chips';
import { List, ListRow } from '@/components/list';
import { PageTitle } from '@/components/page-title';
import { Screen } from '@/components/screen';
import { SearchBar } from '@/components/search-bar';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { useDebounced } from '@/hooks/use-debounced';
import { useListBack } from '@/hooks/use-list-back';
import { useTheme } from '@/hooks/use-theme';
import { sqliteCache } from '@/lib/db';
import { errorText } from '@/lib/errors';
import { formatTime } from '@/lib/format';
import { useApp, useServerQuery } from '@/state/app';

export default function Procedures() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const back = useListBack('procedures');
  const { api, company } = useApp();
  const [search, setSearch] = useState('');
  const [folder, setFolder] = useState('all');
  const term = useDebounced(search.trim());
  const list = useServerQuery(['procedures', term], () => api.procedures(term));
  const all = list.data?.data.data ?? [];
  const folders = [...new Set(all.map(p => p.folder).filter((f): f is string => Boolean(f)))];
  // A search can leave the chosen folder with no match and its chip hidden;
  // then the filter falls back to All, so nothing is hidden without a control.
  const active = folders.includes(folder) ? folder : 'all';
  const rows = active === 'all' ? all : all.filter(p => p.folder === active);
  const ids = all.map(p => p.id);

  // "Saved" marks the procedures this phone can open offline: the reader
  // keeps each one it opens, under the same key useServerQuery uses.
  const saved = useQuery({
    queryKey: [company?.id ?? 0, 'procedures-saved', ...ids],
    queryFn: async () => {
      const found = await Promise.all(ids.map(id => sqliteCache.read(`${company?.id ?? 0}:procedure:${id}`).then(row => (row ? id : 0)).catch(() => 0)));
      return new Set(found.filter(Boolean));
    },
    enabled: ids.length > 0,
  });

  return (
    <Screen onRefresh={() => list.refetch()} refreshing={list.isRefetching}>
      <PageTitle back={back} title={t('procedures.title')} subtitle={t('procedures.subtitle')} />
      <SearchBar value={search} onChangeText={setSearch} placeholder={t('procedures.search')} />
      {folders.length > 1 ? (
        <FilterChips
          value={active}
          onChange={setFolder}
          options={[{ value: 'all', label: t('procedures.all') }, ...folders.map(f => ({ value: f, label: f }))]}
        />
      ) : null}
      {list.isPending ? (
        <LoadingView />
      ) : list.error ? (
        <ErrorView message={errorText(t, list.error)} onRetry={() => list.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon="book-outline" title={t('procedures.empty')} />
      ) : (
        <>
          <List>
            {rows.map(procedure => (
              <ListRow
                key={procedure.id}
                icon="book-outline"
                title={procedure.title}
                subtitle={procedure.folder ?? undefined}
                chip={saved.data?.has(procedure.id) ? { label: t('procedures.saved'), tone: 'success' } : undefined}
                onPress={() => router.push(`/procedure/${procedure.id}`)}
              />
            ))}
          </List>
          <Text style={[styles.hint, { color: colors.textMuted }]}>
            {list.data?.fromCache ? t('common.savedCopy', { time: formatTime(list.data.savedAt, i18n.language) }) : t('procedures.offlineHint')}
          </Text>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ hint: { fontSize: 12.5, textAlign: 'center' } });
