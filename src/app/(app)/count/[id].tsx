import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Ionicons } from '@/components/icon';
import { Notice } from '@/components/notice';
import { PageTitle } from '@/components/page-title';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { Stepper } from '@/components/stepper';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { errorText } from '@/lib/errors';
import { formatQuantity } from '@/lib/format';
import { useApp, useServerQuery } from '@/state/app';

// A stock count may wait on the phone (protected decision "Offline writes"):
// it goes into the outbox with its Idempotency-Key and is replayed in order.
// Online, the outbox sends it at once; the screen does not wait for that.
export default function CountStock() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { api, queue, online, newKey } = useApp();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ id: string; product?: string; uom?: string }>();
  const id = Number(params.id);
  const productId = Number(params.product);
  const quantities = useServerQuery(['quantities', productId], () => api.quantities(productId), { enabled: productId > 0 });
  const row = quantities.data?.data.data.find(q => q.id === id);
  const lang = i18n.language;
  const [value, setValue] = useState<string>();
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const key = useRef(newKey());

  if (quantities.isPending) return <Screen><PageTitle back={t('stock.title')} /><LoadingView /></Screen>;
  if (quantities.error || !row) {
    return (
      <Screen>
        <PageTitle back={t('stock.title')} />
        {quantities.error ? <ErrorView message={errorText(t, quantities.error)} onRetry={() => quantities.refetch()} /> : <EmptyState icon="cube-outline" title={t('common.notFound')} />}
      </Screen>
    );
  }

  const product = row.product?.name ?? '';
  const uom = params.uom ?? '';
  // Starts at what DEKA has, so a matching shelf is one tap; the person changes it to what they see.
  const shown = value ?? String(row.quantity);

  async function save() {
    const counted = Number(shown.replace(',', '.'));
    if (shown.trim() === '' || !Number.isFinite(counted) || counted < 0) {
      setMissing(true);
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      await queue.add('stock_count', {
        method: 'PATCH',
        path: api.countPath(id),
        body: { counted_quantity: counted },
        label: t('count.label', { product, quantity: formatQuantity(counted, lang) }),
        key: key.current,
      });
      if (online) {
        await queue.flush();
        await queryClient.invalidateQueries({ predicate: q => q.queryKey.includes('quantities') });
      }
      router.back();
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      footer={
        <>
          <Notice tone="info" icon="cloud-done-outline" message={t('count.offlineOk')} />
          {error ? <Notice tone="danger" message={errorText(t, error)} /> : null}
          <Button label={t('count.save')} onPress={save} loading={busy} disabled={busy} />
        </>
      }>
      <PageTitle back={product} title={t('count.title')} subtitle={t('count.subtitle')} />
      <Card style={styles.card}>
        <View style={styles.productRow}>
          <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="cube-outline" size={20} color={colors.primary} />
          </View>
          <Text style={[styles.product, { color: colors.text }]}>{product}</Text>
        </View>
        <View style={[styles.line, { backgroundColor: colors.border }]} />
        <View style={styles.pair}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>{t('count.place')}</Text>
          <Text style={[styles.value, { color: colors.text }]}>{row.location?.full_name ?? row.location?.name ?? '—'}</Text>
        </View>
        <View style={styles.pair}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>{t('count.dekaHas')}</Text>
          <Text style={[styles.value, styles.number, { color: colors.text }]}>{`${formatQuantity(row.quantity, lang)} ${uom}`.trim()}</Text>
        </View>
      </Card>
      <View style={styles.field}>
        <Text style={[styles.fieldLabel, { color: colors.text }]}>{t('count.counted')}</Text>
        <Stepper label={t('count.counted')} value={shown} onChange={text => { setValue(text); setMissing(false); }} decimals />
        <Text style={[styles.hint, { color: missing ? colors.danger : colors.textMuted }]}>{missing ? t('count.missing') : t('count.applyHint')}</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.sm },
  productRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  icon: { width: 42, height: 42, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  product: { fontSize: 15.5, fontWeight: '800', flex: 1 },
  line: { height: StyleSheet.hairlineWidth, marginVertical: 4 },
  pair: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.md },
  label: { fontSize: 13 },
  value: { fontSize: 13.5, fontWeight: '800', flexShrink: 1, textAlign: 'right' },
  number: { fontVariant: ['tabular-nums'] },
  field: { gap: Spacing.sm },
  fieldLabel: { fontSize: 13, fontWeight: '800' },
  hint: { fontSize: 12.5 },
});
