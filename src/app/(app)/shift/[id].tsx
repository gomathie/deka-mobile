import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { List } from '@/components/list';
import { Notice } from '@/components/notice';
import { PageTitle } from '@/components/page-title';
import { Screen } from '@/components/screen';
import { PickerField } from '@/components/sheet';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { Stepper } from '@/components/stepper';
import { TextField } from '@/components/text-field';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { ShiftInput } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { amountInput, formatQuantity } from '@/lib/format';
import { currentShift, shiftWindow, SHIFTS, type ShiftName } from '@/lib/shifts';
import { useApp, useServerQuery } from '@/state/app';

// Shift output may wait on the phone (protected decision "Offline writes",
// widened for manufacturing). The server's submission_key makes a replay
// return the stored shift, so it is the same UUID as the Idempotency-Key:
// a double tap or a resend records the shift once.
export default function ShiftOutput() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { api, queue, online, newKey } = useApp();
  const queryClient = useQueryClient();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const orders = useServerQuery(['orders'], api.orders);
  const order = orders.data?.data.data.find(o => o.id === id);
  const lang = i18n.language;
  const [shift, setShift] = useState<ShiftName>(currentShift());
  const [good, setGood] = useState('0');
  const [rejected, setRejected] = useState('0');
  const [materials, setMaterials] = useState<Record<number, string>>({});
  const [note, setNote] = useState('');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [goodMissing, setGoodMissing] = useState(false);
  const [error, setError] = useState<unknown>();
  const submissionKey = useRef(newKey());

  if (orders.isPending) return <Screen><PageTitle back={t('manufacturing.title')} /><LoadingView /></Screen>;
  if (orders.error || !order) {
    return (
      <Screen>
        <PageTitle back={t('manufacturing.title')} />
        {orders.error ? <ErrorView message={errorText(t, orders.error)} onRetry={() => orders.refetch()} /> : <EmptyState icon="water-outline" title={t('common.notFound')} />}
      </Screen>
    );
  }
  const closed = order.state === 'done' || order.state === 'cancel';

  async function save() {
    if (!order) return;
    // An empty field is not "nothing made": ask, as the count screen does.
    if (good.trim() === '' || !Number.isFinite(Number(good))) {
      setGoodMissing(true);
      return;
    }
    setBusy(true);
    setError(undefined);
    const input: ShiftInput = {
      submission_key: submissionKey.current,
      manufacturing_order_id: order.id,
      ...shiftWindow(shift),
      good_quantity: Number(good) || 0,
      rejected_quantity: Number(rejected) || 0,
      materials: (order.components ?? [])
        .filter(c => materials[c.product_id] !== undefined && materials[c.product_id] !== '')
        .map(c => ({ product_id: c.product_id, quantity: Number(materials[c.product_id]) })),
      ...(note.trim() ? { notes: note.trim() } : {}),
    };
    try {
      await queue.add('shift_production', {
        method: 'POST',
        path: api.shiftPath,
        body: input,
        label: t('shift.label', { order: order.reference, quantity: formatQuantity(input.good_quantity, lang), uom: order.uom }),
        key: submissionKey.current,
      });
      if (online) {
        await queue.flush();
        // Progress, the new lot waiting for its check, and Home's list change.
        await queryClient.invalidateQueries({ predicate: q => q.queryKey.some(part => ['orders', 'batches', 'attention'].includes(String(part))) });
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
          {closed ? <Notice tone="warning" message={t('shift.closed')} /> : <Notice tone="info" icon="cloud-done-outline" message={t('shift.offlineOk')} />}
          {error ? <Notice tone="danger" message={errorText(t, error)} /> : null}
          <Button label={t('shift.save')} onPress={save} loading={busy} disabled={busy || closed} />
        </>
      }>
      <PageTitle back={order.reference} title={t('shift.title')} subtitle={order.product.name} />
      <PickerField
        label={t('shift.shift')}
        icon="time-outline"
        options={SHIFTS.map(name => ({ value: name, label: t(`shift.shifts.${name}`) }))}
        value={shift}
        placeholder={t('common.choose')}
        onChange={value => setShift(value as ShiftName)}
        open={open}
        setOpen={setOpen}
      />
      <View style={styles.field}>
        <Text style={[styles.label, { color: colors.text }]}>{t('shift.good', { uom: order.uom })}</Text>
        <Stepper label={t('shift.good', { uom: order.uom })} value={good} onChange={text => { setGood(text); setGoodMissing(false); }} />
        {goodMissing ? <Text style={[styles.missing, { color: colors.danger }]} accessibilityLiveRegion="polite">{t('shift.goodMissing', { uom: order.uom })}</Text> : null}
      </View>
      <View style={styles.field}>
        <Text style={[styles.label, { color: colors.text }]}>{t('shift.rejected', { uom: order.uom })}</Text>
        <Stepper label={t('shift.rejected', { uom: order.uom })} value={rejected} onChange={setRejected} size="small" />
      </View>
      {order.components?.length ? (
        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.text }]}>{t('shift.materials')}</Text>
          <List>
            {order.components.map(component => (
              <View key={component.product_id} style={styles.material}>
                <View style={styles.flex}>
                  <Text style={[styles.materialName, { color: colors.text }]}>{component.name}</Text>
                  <Text style={[styles.materialNote, { color: colors.textSecondary }]}>
                    {t('shift.planned', { quantity: formatQuantity(component.quantity, lang), uom: component.uom })}
                  </Text>
                </View>
                <View style={styles.materialInput}>
                  <TextField
                    label={component.name}
                    labelHidden
                    value={materials[component.product_id] ?? ''}
                    onChangeText={text => setMaterials(m => ({ ...m, [component.product_id]: amountInput(text) }))}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    trailing={<Text style={{ color: colors.textSecondary }}>{component.uom}</Text>}
                    style={styles.materialValue}
                  />
                </View>
              </View>
            ))}
          </List>
        </View>
      ) : null}
      <TextField label={`${t('shift.note')} ${t('common.optional')}`} value={note} onChangeText={setNote} maxLength={500} multiline />
    </Screen>
  );
}

const styles = StyleSheet.create({
  field: { gap: Spacing.sm },
  label: { fontSize: 13, fontWeight: '800' },
  missing: { fontSize: 12.5 },
  material: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  flex: { flex: 1 },
  materialName: { fontSize: 14, fontWeight: '800' },
  materialNote: { fontSize: 12, marginTop: 2 },
  materialInput: { width: 128 },
  materialValue: { textAlign: 'right', fontWeight: '800', fontVariant: ['tabular-nums'] },
});
