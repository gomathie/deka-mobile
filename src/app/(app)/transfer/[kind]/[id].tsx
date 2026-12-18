import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { FigureCard } from '@/components/figure-card';
import { List, ListRow } from '@/components/list';
import { Notice } from '@/components/notice';
import { PageTitle } from '@/components/page-title';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { TRANSFER_KINDS, type TransferKind } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { formatQuantity, formatTime, localDate } from '@/lib/format';
import { RequestError } from '@/lib/session';
import { when } from '@/lib/when';
import { nextKey } from '@/lib/write-key';
import { useApp, useServerQuery } from '@/state/app';

export default function TransferDetail() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { api, online, newKey } = useApp();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ kind: string; id: string }>();
  const kind = (TRANSFER_KINDS as string[]).includes(params.kind) ? (params.kind as TransferKind) : undefined;
  const id = Number(params.id);
  const query = useServerQuery(['transfer', kind ?? '', id], () => api.transfer(kind as TransferKind, id), { enabled: Boolean(kind) && id > 0 });
  const transfer = query.data?.data.data;
  const lang = i18n.language;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  // Transfer validation is never queued (protected decision). One key per screen.
  const key = useRef(newKey());

  if (!kind) return <Screen><PageTitle back={t('transfers.title')} /><EmptyState icon="swap-horizontal-outline" title={t('common.notFound')} /></Screen>;
  if (query.isPending) return <Screen><PageTitle back={t('transfers.title')} /><LoadingView /></Screen>;
  if (query.error || !transfer) {
    return (
      <Screen>
        <PageTitle back={t('transfers.title')} />
        {query.error && !(query.error instanceof RequestError && query.error.status === 404)
          ? <ErrorView message={errorText(t, query.error)} onRetry={() => query.refetch()} />
          : <EmptyState icon="swap-horizontal-outline" title={t('common.notFound')} />}
      </Screen>
    );
  }

  const ready = transfer.state === 'assigned';
  const place = (l: typeof transfer.source_location) => l?.full_name ?? l?.name ?? '—';

  async function validate() {
    setBusy(true);
    setError(undefined);
    try {
      await api.validate(kind as TransferKind, id, key.current);
      await queryClient.invalidateQueries({ predicate: q => q.queryKey.some(part => ['transfers', 'transfer', 'attention', 'quantities'].includes(String(part))) });
      router.back();
    } catch (failure) {
      key.current = nextKey(failure, key.current, newKey);
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      onRefresh={() => query.refetch()}
      refreshing={query.isRefetching}
      footer={ready ? (
        <>
          {!online ? <Notice tone="warning" message={t('transfers.offline')} /> : null}
          {error ? <Notice tone="danger" message={errorText(t, error)} /> : null}
          <Button label={t('transfers.validate')} icon="checkmark" onPress={validate} loading={busy} disabled={!online || busy} />
        </>
      ) : undefined}>
      <PageTitle back={t('transfers.title')} />
      <FigureCard
        eyebrow={t(`transfers.kind.${kind}`)}
        value={transfer.name}
        compact
        chip={ready ? <Badge label={t('transfers.ready')} tone="success" /> : undefined}
        sub={[transfer.partner ? t('transfers.from', { name: transfer.partner.name }) : null, transfer.origin].filter(Boolean).join(' · ') || undefined}
        pairs={[
          kind === 'receipts'
            ? { label: t('transfers.into'), value: place(transfer.destination_location) }
            : { label: t('transfers.fromPlace'), value: place(transfer.source_location) },
          kind === 'internal-transfers'
            ? { label: t('transfers.into'), value: place(transfer.destination_location) }
            : { label: t('transfers.expected'), value: when(transfer.scheduled_at, lang, localDate(), t('common.today')) || '—' },
        ]}
      />
      <View style={styles.section}>
        <Text style={[styles.heading, { color: colors.text }]} accessibilityRole="header">{t('transfers.lines')}</Text>
        {transfer.moves?.length ? (
          <List>
            {transfer.moves.map(move => (
              <ListRow
                key={move.id}
                icon="cube-outline"
                title={move.product?.name ?? '—'}
                value={t('transfers.planned', { quantity: formatQuantity(move.product_uom_qty, lang), uom: move.uom?.name ?? '' }).trim()}
              />
            ))}
          </List>
        ) : null}
        <Text style={[styles.hint, { color: colors.textMuted }]}>{t('transfers.webOnly')}</Text>
      </View>
      {query.data?.fromCache ? <Text style={[styles.hint, { color: colors.textMuted }]}>{t('common.savedCopy', { time: formatTime(query.data.savedAt, lang) })}</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.sm },
  heading: { fontSize: 15, fontWeight: '800' },
  hint: { fontSize: 12.5 },
});
