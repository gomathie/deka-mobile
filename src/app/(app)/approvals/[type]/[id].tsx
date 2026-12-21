import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Badge } from '@/components/badge';
import { Button, ButtonPair } from '@/components/button';
import { Card } from '@/components/card';
import { Figure, Header, HeaderFacts } from '@/components/header';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { ConfirmSheet } from '@/components/sheet';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import type { ApprovalType } from '@/lib/api';
import { errorText, fieldError } from '@/lib/errors';
import { formatDay, formatMoney, formatTime } from '@/lib/format';
import { RequestError } from '@/lib/session';
import { nextKey } from '@/lib/write-key';
import { useApp, useServerQuery } from '@/state/app';

type Decision = 'approve' | 'refuse';

// The detail comes from the approvals list: every fact about one request is
// in it, so a request that is no longer in the list was decided already.
export default function ApprovalDetail() {
  const { t, i18n } = useTranslation();
  const { api, online, newKey } = useApp();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ type: string; id: string }>();
  const type = params.type as ApprovalType;
  const id = Number(params.id);
  const list = useServerQuery(['approvals'], api.approvals);
  const item = list.data?.data.data.find(row => row.type === type && row.id === id);
  const [asking, setAsking] = useState<Decision>();
  const [reason, setReason] = useState('');
  const [reasonMissing, setReasonMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  // One key per decision on this screen: a double tap or a retry after a lost
  // answer can never decide twice (the server returns the first result).
  const key = useRef(newKey());
  const lang = i18n.language;

  function ask(decision: Decision) {
    setError(undefined);
    setReasonMissing(false);
    setAsking(decision);
  }

  async function decide() {
    if (!asking) return;
    // The server decides whether a reason is required; asking here only saves a round trip.
    if (asking === 'refuse' && !reason.trim()) {
      setReasonMissing(true);
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      await api.decide(type, id, asking, asking === 'refuse' ? reason.trim() : '', key.current);
      await queryClient.invalidateQueries({ predicate: q => q.queryKey.includes('approvals') || q.queryKey.includes('attention') });
      setAsking(undefined);
      router.back();
    } catch (failure) {
      key.current = nextKey(failure, key.current, newKey);
      setError(failure);
      // Gone: the page under the sheet says so.
      if (failure instanceof RequestError && failure.status === 404) setAsking(undefined);
    } finally {
      setBusy(false);
    }
  }

  const gone = error instanceof RequestError && error.status === 404;
  const back = t('approvals.title');

  if (!item || gone) {
    return (
      <Screen header={<Header back={back} />}>
        {list.isPending ? (
          <LoadingView />
        ) : list.error ? (
          <ErrorView error={list.error} onRetry={() => list.refetch()} />
        ) : (
          <EmptyState icon="checkmark-done-outline" title={t('approvals.gone')} />
        )}
      </Screen>
    );
  }

  const may = (decision: Decision) => item.actions.includes(decision);
  const amount = item.amount ? formatMoney(item.amount, item.currency ?? '', lang) : undefined;
  const moment = (iso: string) => `${formatDay(iso, lang)}, ${formatTime(iso, lang)}`;
  const times = [
    ...(item.starts_at ? [{ label: t('approvals.from'), value: moment(item.starts_at) }] : []),
    ...(item.ends_at ? [{ label: t('approvals.until'), value: moment(item.ends_at) }] : []),
  ];
  const refuse = may('refuse') ? <Button label={t('approvals.refuse')} variant="danger" onPress={() => ask('refuse')} disabled={!online} /> : null;
  const approve = may('approve') ? <Button label={t('approvals.approve')} icon="checkmark" onPress={() => ask('approve')} disabled={!online} /> : null;
  const problem = error && !fieldError(error, 'reason') ? errorText(t, error) : undefined;

  return (
    <Screen
      header={
        <Header back={back} size="record" right={<Badge label={t(`approvals.types.${item.type}`)} tone="sand" />} title={item.title} subtitle={t('approvals.requestedBy', { name: item.requested_by })}>
          {item.amount ? <Figure label={t('approvals.amount')} amount={item.amount} currency={item.currency ?? ''} /> : null}
          {times.length ? <HeaderFacts facts={times} /> : null}
        </Header>
      }
      footer={
        <>
          {/* Decisions need the server: never kept for later (protected decision "Offline writes"). */}
          {!online ? <Notice tone="waiting" message={t('approvals.offline')} /> : null}
          {/* The server offers Approve only when the booking has a vehicle (lead, 2026-12-19). */}
          {item.type === 'vehicle_booking' && !approve && refuse ? <Notice icon="car-outline" message={t('approvals.chooseVehicle')} /> : null}
          {refuse && approve ? <ButtonPair>{[refuse, approve]}</ButtonPair> : refuse ?? approve}
        </>
      }>
      <Card>
        {item.summary ? <Text>{item.summary}</Text> : null}
        <Text size={13} color="textSecondary">
          {t('approvals.submitted', { date: formatDay(item.requested_at, lang), time: formatTime(item.requested_at, lang) })}
        </Text>
      </Card>

      <ConfirmSheet
        visible={asking === 'approve'}
        onClose={() => setAsking(undefined)}
        title={t(`approvals.approveTitle.${item.type}`)}
        subtitle={[item.title, amount].filter(Boolean).join(' · ')}
        label={t('approvals.approve')}
        icon="checkmark"
        onConfirm={decide}
        busy={busy}
        disabled={!online}
        problem={problem}
      />
      <ConfirmSheet
        visible={asking === 'refuse'}
        onClose={() => setAsking(undefined)}
        title={t(`approvals.refuseTitle.${item.type}`)}
        subtitle={item.type === 'purchase_order' ? t('approvals.orderCancelled') : undefined}
        label={t('approvals.refuse')}
        danger
        onConfirm={decide}
        busy={busy}
        disabled={!online}
        problem={problem}>
        <TextField
          label={t('approvals.reason')}
          placeholder={t('approvals.reasonPlaceholder')}
          value={reason}
          onChangeText={value => { setReason(value); setReasonMissing(false); }}
          multiline
          maxLength={2000}
          error={reasonMissing ? t('approvals.reasonNeeded') : fieldError(error, 'reason')}
        />
      </ConfirmSheet>
    </Screen>
  );
}
