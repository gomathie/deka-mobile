import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Heading, Hint } from '@/components/card';
import { Header, HeaderFacts } from '@/components/header';
import { List, ListRow } from '@/components/list';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { ConfirmSheet } from '@/components/sheet';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { TRANSFER_KINDS, type TransferKind } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { formatQuantity, formatTime, localDate } from '@/lib/format';
import { RequestError } from '@/lib/session';
import { when } from '@/lib/when';
import { nextKey } from '@/lib/write-key';
import { useApp, useServerQuery } from '@/state/app';

export default function TransferDetail() {
  const { t, i18n } = useTranslation();
  const { api, online, newKey } = useApp();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ kind: string; id: string }>();
  const kind = (TRANSFER_KINDS as string[]).includes(params.kind) ? (params.kind as TransferKind) : undefined;
  const id = Number(params.id);
  const query = useServerQuery(['transfer', kind ?? '', id], () => api.transfer(kind as TransferKind, id), { enabled: Boolean(kind) && id > 0 });
  const transfer = query.data?.data.data;
  const lang = i18n.language;
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  // Transfer validation is never queued (protected decision). One key per screen.
  const key = useRef(newKey());

  const back = t('transfers.title');
  if (!kind) return <Screen header={<Header back={back} />}><EmptyState icon="swap-horizontal-outline" title={t('common.notFound')} /></Screen>;
  if (query.isPending) return <Screen header={<Header back={back} />}><LoadingView /></Screen>;
  if (query.error || !transfer) {
    return (
      <Screen header={<Header back={back} />}>
        {query.error && !(query.error instanceof RequestError && query.error.status === 404)
          ? <ErrorView error={query.error} onRetry={() => query.refetch()} />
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
      setAsking(false);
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
      header={
        <Header
          back={back}
          eyebrow={t(`transfers.kind.${kind}`)}
          title={transfer.name}
          subtitle={[transfer.partner ? t('transfers.from', { name: transfer.partner.name }) : null, transfer.origin].filter(Boolean).join(' · ') || undefined}
          right={ready ? <Badge label={t('transfers.ready')} tone="good" /> : undefined}>
          <HeaderFacts
            facts={[
              kind === 'receipts'
                ? { label: t('transfers.into'), value: place(transfer.destination_location) }
                : { label: t('transfers.fromPlace'), value: place(transfer.source_location) },
              kind === 'internal-transfers'
                ? { label: t('transfers.into'), value: place(transfer.destination_location) }
                : { label: t('transfers.expected'), value: when(transfer.scheduled_at, lang, localDate(), t('common.today')) || '—' },
            ]}
          />
        </Header>
      }
      footer={ready ? (
        <>
          {!online ? <Notice tone="waiting" message={t('transfers.offline')} /> : null}
          <Button label={t('transfers.validate')} icon="checkmark" onPress={() => { setError(undefined); setAsking(true); }} disabled={!online} />
        </>
      ) : undefined}>
      <Heading>{t('transfers.lines')}</Heading>
      {transfer.moves?.length ? (
        <List>
          {transfer.moves.map(move => (
            <ListRow
              key={move.id}
              icon="cube-outline"
              tone="neutral"
              title={move.product?.name ?? '—'}
              value={t('transfers.planned', { quantity: formatQuantity(move.product_uom_qty, lang), uom: move.uom?.name ?? '' }).trim()}
            />
          ))}
        </List>
      ) : null}
      <Hint>{t('transfers.webOnly')}</Hint>
      {query.data?.fromCache ? <Hint>{t('common.savedCopy', { time: formatTime(query.data.savedAt, lang) })}</Hint> : null}

      {/* Stock moves at once and the phone cannot take it back, so it asks first (lead, 2026-12-19). */}
      <ConfirmSheet
        visible={asking}
        onClose={() => setAsking(false)}
        title={t('transfers.confirmTitle', { name: transfer.name })}
        subtitle={t('transfers.confirmBody')}
        label={t('transfers.validate')}
        icon="checkmark"
        onConfirm={validate}
        busy={busy}
        disabled={!online}
        problem={error ? errorText(t, error) : undefined}
      />
    </Screen>
  );
}
