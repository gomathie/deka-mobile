import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ApprovalCard } from '@/components/approval-card';
import { Hint } from '@/components/card';
import { Header } from '@/components/header';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { Text } from '@/components/text';
import { useListBack } from '@/hooks/use-list-back';
import { useTheme } from '@/hooks/use-theme';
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
    <Screen
      gap={10}
      onRefresh={() => query.refetch()}
      refreshing={query.isRefetching}
      header={
        <Header
          back={back}
          title={t('approvals.title')}
          subtitle={t('approvals.subtitle')}
          right={items.length ? (
            <View style={[styles.count, { backgroundColor: colors.accent }]} accessible accessibilityLabel={`${t('approvals.waiting')}: ${items.length}`}>
              <Text size={18} weight={600} color="onAccent" maxFontSizeMultiplier={1.2}>{items.length}</Text>
            </View>
          ) : undefined}
        />
      }>
      {query.isPending ? (
        <LoadingView />
      ) : query.error ? (
        <ErrorView error={query.error} onRetry={() => query.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState icon="checkmark" tone="good" title={t('approvals.emptyTitle')} message={t('approvals.emptyBody')} />
      ) : (
        <>
          {items.map(item => <ApprovalCard key={`${item.type}-${item.id}`} item={item} />)}
          {query.data?.fromCache ? <Hint>{t('common.savedCopy', { time: formatTime(query.data.savedAt, i18n.language) })}</Hint> : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  count: { minWidth: 44, height: 44, borderRadius: 22, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
});
