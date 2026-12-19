import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { ApprovalCard } from '@/components/approval-card';
import { Badge } from '@/components/badge';
import { PageTitle } from '@/components/page-title';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { Spacing } from '@/constants/theme';
import { useListBack } from '@/hooks/use-list-back';
import { useTheme } from '@/hooks/use-theme';
import { errorText } from '@/lib/errors';
import { formatTime } from '@/lib/format';
import { useApp, useServerQuery } from '@/state/app';

export default function Approvals() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { api } = useApp();
  const back = useListBack('approvals');
  const query = useServerQuery(['approvals'], api.approvals);
  const items = query.data?.data.data ?? [];

  return (
    <Screen onRefresh={() => query.refetch()} refreshing={query.isRefetching}>
      <PageTitle back={back} title={t('approvals.title')} subtitle={t('approvals.subtitle')} />
      {query.isPending ? (
        <LoadingView />
      ) : query.error ? (
        <ErrorView message={errorText(t, query.error)} onRetry={() => query.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState icon="checkmark-done-circle-outline" title={t('approvals.emptyTitle')} message={t('approvals.emptyBody')} />
      ) : (
        <>
          <View style={styles.meta}>
            <Badge label={`${t('approvals.waiting')}  ${items.length}`} tone="warning" size="md" />
            {query.data?.fromCache ? (
              <Text style={[styles.saved, { color: colors.textMuted }]}>{t('common.savedCopy', { time: formatTime(query.data.savedAt, i18n.language) })}</Text>
            ) : null}
          </View>
          {items.map(item => <ApprovalCard key={`${item.type}-${item.id}`} item={item} />)}
          <Text style={[styles.hint, { color: colors.textMuted }]}>{t('approvals.hint')}</Text>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  saved: { fontSize: 12 },
  hint: { fontSize: 12.5, textAlign: 'center', lineHeight: 18 },
});
