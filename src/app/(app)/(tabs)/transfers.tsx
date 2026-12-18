import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import { Button } from '@/components/button';
import { FilterChips } from '@/components/filter-chips';
import { List, ListRow } from '@/components/list';
import { PageTitle } from '@/components/page-title';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { useListBack } from '@/hooks/use-list-back';
import { useTheme } from '@/hooks/use-theme';
import { TRANSFER_KINDS, type TransferKind } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { formatTime, localDate } from '@/lib/format';
import { transferPlaces, when } from '@/lib/when';
import { useApp, useServerPages } from '@/state/app';

export default function Transfers() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const back = useListBack('transfers');
  const { api } = useApp();
  const [kind, setKind] = useState<TransferKind>('receipts');
  const [pages, setPages] = useState(1);
  const list = useServerPages(['transfers', kind], page => api.transfers(kind, page), pages);
  const lang = i18n.language;
  const today = localDate();

  return (
    <Screen onRefresh={list.refetch} refreshing={list.isRefetching}>
      <PageTitle back={back} title={t('transfers.title')} subtitle={t('transfers.subtitle')} />
      <FilterChips
        options={TRANSFER_KINDS.map(value => ({ value, label: t(`transfers.kinds.${value}`) }))}
        value={kind}
        onChange={value => { setKind(value as TransferKind); setPages(1); }}
      />
      {list.isPending ? (
        <LoadingView />
      ) : list.error ? (
        <ErrorView message={errorText(t, list.error)} onRetry={() => list.refetch()} />
      ) : list.rows.length === 0 ? (
        <EmptyState icon="swap-horizontal-outline" title={t('transfers.empty')} message={t('transfers.emptyBody')} />
      ) : (
        <>
          <List>
            {list.rows.map(transfer => (
              <ListRow
                key={transfer.id}
                icon="swap-horizontal-outline"
                title={transfer.name}
                subtitle={[transferPlaces(transfer), when(transfer.scheduled_at, lang, today)].filter(Boolean).join(' · ')}
                chip={{ label: t('transfers.ready'), tone: 'success' }}
                onPress={() => router.push(`/transfer/${kind}/${transfer.id}`)}
              />
            ))}
          </List>
          {list.hasMore ? <Button label={t('common.showMore')} variant="outline" loading={list.loadingMore} onPress={() => setPages(n => n + 1)} /> : null}
          {list.fromCache ? <Text style={[styles.hint, { color: colors.textMuted }]}>{t('common.savedCopy', { time: formatTime(list.savedAt, lang) })}</Text> : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ hint: { fontSize: 12.5, textAlign: 'center' } });
