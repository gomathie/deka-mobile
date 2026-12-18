import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Eyebrow } from '@/components/eyebrow';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { TextField } from '@/components/text-field';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { ApprovalType } from '@/lib/api';
import { errorText, fieldError } from '@/lib/errors';
import { formatDate, formatMoney, formatTime } from '@/lib/format';
import { RequestError } from '@/lib/session';
import { nextKey } from '@/lib/write-key';
import { useApp, useServerQuery } from '@/state/app';

export default function ApprovalDecision() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { api, online, newKey } = useApp();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ type: string; id: string }>();
  const type = params.type as ApprovalType;
  const id = Number(params.id);
  const list = useServerQuery(['approvals'], api.approvals);
  const item = list.data?.data.data.find(a => a.type === type && a.id === id);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState<'approve' | 'refuse'>();
  const [error, setError] = useState<unknown>();
  const [reasonMissing, setReasonMissing] = useState(false);
  // One key per decision on this screen: a double tap or a retry after a lost
  // answer can never decide twice (the server returns the first result).
  const key = useRef(newKey());
  const lang = i18n.language;

  async function decide(decision: 'approve' | 'refuse') {
    // The server decides whether a reason is required; asking here only saves a round trip.
    if (decision === 'refuse' && !reason.trim()) {
      setReasonMissing(true);
      return;
    }
    setBusy(decision);
    setError(undefined);
    try {
      await api.decide(type, id, decision, reason.trim(), key.current);
      await queryClient.invalidateQueries({ predicate: q => q.queryKey.includes('approvals') || q.queryKey.includes('attention') });
      router.back();
    } catch (failure) {
      key.current = nextKey(failure, key.current, newKey);
      setError(failure);
    } finally {
      setBusy(undefined);
    }
  }

  const gone = error instanceof RequestError && error.status === 404;

  return (
    <Screen>
      <ScreenHeader title={t('approvals.title')} onBack={() => router.back()} />
      {list.isPending ? (
        <LoadingView />
      ) : list.error ? (
        <ErrorView message={errorText(t, list.error)} onRetry={() => list.refetch()} />
      ) : !item || gone ? (
        <EmptyState icon="checkmark-done-outline" title={t('approvals.gone')} />
      ) : (
        <>
          <View style={styles.heading}>
            <Badge label={t(`approvals.types.${item.type}`)} tone="primary" size="md" />
            <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">{item.title}</Text>
            <Text style={[styles.by, { color: colors.textSecondary }]}>{t('approvals.requestedBy', { name: item.requested_by })}</Text>
          </View>

          {item.amount ? (
            <View style={[styles.amountCard, { backgroundColor: colors.ink }]}>
              <Eyebrow color={colors.onInkSecondary}>{t('approvals.amount')}</Eyebrow>
              <Text style={[styles.amount, { color: colors.onInk }]}>{formatMoney(item.amount, item.currency ?? '', lang)}</Text>
            </View>
          ) : null}

          <Card style={styles.details}>
            {item.summary ? <Text style={[styles.summary, { color: colors.text }]}>{item.summary}</Text> : null}
            <Text style={[styles.when, { color: colors.textMuted }]}>
              {t('approvals.submitted', { date: formatDate(item.requested_at, lang), time: formatTime(item.requested_at, lang) })}
            </Text>
          </Card>

          <TextField
            label={t('approvals.reason')}
            placeholder={t('approvals.reasonPlaceholder')}
            value={reason}
            onChangeText={value => { setReason(value); setReasonMissing(false); }}
            multiline
            style={styles.reason}
            error={reasonMissing ? t('approvals.reasonNeeded') : fieldError(error, 'reason')}
          />

          {/* Decisions need the server: never kept for later (protected decision "Offline writes"). */}
          {!online ? <Notice tone="warning" message={t('approvals.offline')} /> : null}
          {error && !gone && !fieldError(error, 'reason') ? <Notice tone="danger" message={errorText(t, error)} /> : null}

          <View style={styles.actions}>
            {item.actions.includes('approve') ? (
              <Button label={t('approvals.approve')} icon="checkmark" onPress={() => decide('approve')} loading={busy === 'approve'} disabled={!online || Boolean(busy)} />
            ) : null}
            {item.actions.includes('refuse') ? (
              <Button label={t('approvals.refuse')} variant="danger" onPress={() => decide('refuse')} loading={busy === 'refuse'} disabled={!online || Boolean(busy)} />
            ) : null}
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 8, alignItems: 'flex-start' },
  title: { fontSize: 25, fontWeight: '800', letterSpacing: -0.8 },
  by: { fontSize: 14 },
  amountCard: { borderRadius: Radius.lg, padding: Spacing.xl, gap: 6 },
  amount: { fontSize: 32, fontWeight: '800', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  details: { gap: Spacing.sm },
  summary: { fontSize: 15, lineHeight: 22 },
  when: { fontSize: 12.5 },
  reason: { minHeight: 88, textAlignVertical: 'top' },
  actions: { gap: Spacing.md },
});
