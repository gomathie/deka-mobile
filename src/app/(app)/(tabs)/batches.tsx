import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import { List, ListRow } from '@/components/list';
import { PageTitle } from '@/components/page-title';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { useListBack } from '@/hooks/use-list-back';
import { useTheme } from '@/hooks/use-theme';
import { errorText } from '@/lib/errors';
import { formatTime } from '@/lib/format';
import { useApp, useServerQuery } from '@/state/app';

export default function Batches() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const back = useListBack('batches');
  const { api } = useApp();
  const query = useServerQuery(['batches'], api.batches);
  const rows = query.data?.data.data ?? [];

  return (
    <Screen onRefresh={() => query.refetch()} refreshing={query.isRefetching}>
      <PageTitle back={back} title={t('batches.title')} subtitle={t('batches.subtitle')} />
      {query.isPending ? (
        <LoadingView />
      ) : query.error ? (
        <ErrorView message={errorText(t, query.error)} onRetry={() => query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon="flask-outline" title={t('batches.empty')} message={t('batches.emptyBody')} />
      ) : (
        <>
          <List>
            {rows.map(lot => (
              <ListRow
                key={lot.id}
                icon="flask-outline"
                iconTone="warning"
                title={lot.name}
                subtitle={lot.product?.name}
                chip={{ label: t('batches.waiting'), tone: 'warning' }}
                onPress={() => router.push(`/batch/${lot.id}`)}
              />
            ))}
          </List>
          {query.data?.fromCache ? <Text style={[styles.hint, { color: colors.textMuted }]}>{t('common.savedCopy', { time: formatTime(query.data.savedAt, i18n.language) })}</Text> : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ hint: { fontSize: 12.5, textAlign: 'center' } });
