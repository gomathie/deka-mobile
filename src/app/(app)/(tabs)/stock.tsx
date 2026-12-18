import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text } from 'react-native';

import { Ionicons } from '@/components/icon';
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
import { useApp, useServerQuery } from '@/state/app';

export default function Stock() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const back = useListBack('stock');
  const { api } = useApp();
  const [search, setSearch] = useState('');
  const term = useDebounced(search.trim());
  const list = useServerQuery(['products', term], () => api.searchProducts(term));
  const rows = list.data?.data.data ?? [];

  return (
    <Screen onRefresh={() => list.refetch()} refreshing={list.isRefetching}>
      <PageTitle back={back} title={t('stock.title')} subtitle={t('stock.subtitle')} />
      <SearchBar
        value={search}
        onChangeText={setSearch}
        placeholder={t('stock.search')}
        trailing={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('stock.scan')}
            onPress={() => router.push('/scan')}
            hitSlop={6}
            style={({ pressed }) => [styles.scan, { backgroundColor: colors.primarySoft }, pressed && styles.pressed]}>
            <Ionicons name="barcode-outline" size={20} color={colors.primary} />
          </Pressable>
        }
      />
      {list.isPending ? (
        <LoadingView />
      ) : list.error ? (
        <ErrorView message={errorText(t, list.error)} onRetry={() => list.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon="cube-outline" title={t('stock.empty')} message={t('stock.hint')} />
      ) : (
        <>
          <List>
            {rows.map(product => (
              <ListRow
                key={product.id}
                icon="cube-outline"
                title={product.name}
                subtitle={[product.reference, product.uom?.name].filter(Boolean).join(' · ') || undefined}
                onPress={() => router.push(`/product/${product.id}`)}
              />
            ))}
          </List>
          {list.data?.fromCache ? <Text style={[styles.hint, { color: colors.textMuted }]}>{t('common.savedCopy', { time: formatTime(list.data.savedAt, i18n.language) })}</Text> : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  scan: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.75 },
  hint: { fontSize: 12.5, textAlign: 'center' },
});
