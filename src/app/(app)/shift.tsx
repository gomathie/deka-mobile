import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Heading } from '@/components/card';
import { Header } from '@/components/header';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { PickerField } from '@/components/sheet';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { Stepper } from '@/components/stepper';
import { TextField } from '@/components/text-field';
import type { ShiftInput } from '@/lib/api';
import { recentDays } from '@/lib/dates';
import { errorText } from '@/lib/errors';
import { amountInput, formatQuantity } from '@/lib/format';
import { isKnownShift, likelyDay, likelyShift } from '@/lib/shifts';
import { useApp, useServerQuery } from '@/state/app';

type Open = 'product' | 'shift' | 'day' | 'lot';
type Gaps = { product?: boolean; good?: boolean; lot?: boolean; materials?: number[] };

// Shift output may wait on the phone (protected decision "Offline writes",
// widened for manufacturing). The server's submission_key makes a replay
// return the stored shift, so it is the same UUID as the Idempotency-Key:
// a double tap or a resend records the shift once.
//
// A shift belongs to a product, not to one of today's orders: the server
// makes its own order and lot from it (lead, 2026-12-19 10:58).
export default function ShiftOutput() {
  const { t, i18n } = useTranslation();
  const { api, queue, online, newKey } = useApp();
  const queryClient = useQueryClient();
  // Kept on the phone like every read, so the form opens without a connection.
  const options = useServerQuery(['shift-options'], api.shiftOptions);
  const form = options.data?.data.data;
  const lang = i18n.language;
  const [productId, setProductId] = useState<string>();
  const [shift, setShift] = useState<string>();
  const [day, setDay] = useState<string>();
  const [lot, setLot] = useState<string>();
  const [good, setGood] = useState('0');
  const [rejected, setRejected] = useState('0');
  const [materials, setMaterials] = useState<Record<number, string>>({});
  const [note, setNote] = useState('');
  const [open, setOpen] = useState<Open>();
  const [busy, setBusy] = useState(false);
  const [gaps, setGaps] = useState<Gaps>({});
  const [error, setError] = useState<unknown>();
  const submissionKey = useRef(newKey());

  const header = <Header back={t('common.back')} title={t('shift.title')} />;
  if (options.isPending) return <Screen header={header}><LoadingView /></Screen>;
  if (options.error || !form) return <Screen header={header}><ErrorView error={options.error} onRetry={() => options.refetch()} /></Screen>;
  if (!form.products.length) return <Screen header={header}><EmptyState icon="water-outline" title={t('shift.noProducts')} message={t('shift.noProductsBody')} /></Screen>;

  const product = form.products.find(p => String(p.id) === productId) ?? (form.products.length === 1 ? form.products[0] : undefined);
  const uom = product?.uom ?? '';
  const chosenShift = shift ?? likelyShift(form.shift_names);
  const chosenDay = day ?? likelyDay(chosenShift);
  const shiftName = (name: string) => (isKnownShift(name) ? t(`shift.shifts.${name}`) : name);
  // The server keeps one lot per shift, the film's: the first material that needs one.
  const film = product?.components.find(c => c.needs_lot && c.lots.length > 0);

  const sheet = (name: Open) => ({ open: open === name, setOpen: (on: boolean) => setOpen(on ? name : undefined) });

  async function save() {
    const made = Number(good);
    const used = (id: number) => materials[id]?.trim() ?? '';
    // Every material is asked for, 0 included: a shift without its materials
    // would leave the stock wrong, and the server refuses it (lead, 10:58).
    const found: Gaps = {
      product: !product,
      good: !(made > 0),
      lot: Boolean(film) && !lot,
      materials: product?.components.filter(c => used(c.product_id) === '').map(c => c.product_id),
    };
    setGaps(found);
    if (!product || !chosenShift || found.good || found.lot || found.materials?.length) return;
    setBusy(true);
    setError(undefined);
    const input: ShiftInput = {
      submission_key: submissionKey.current,
      product_id: product.id,
      produced_on: chosenDay,
      shift_name: chosenShift,
      good_quantity: made,
      rejected_quantity: Number(rejected) || 0,
      materials: product.components.map(c => ({ product_id: c.product_id, quantity: Number(used(c.product_id)) })),
      ...(film && lot ? { film_lot_id: Number(lot) } : {}),
      ...(note.trim() ? { notes: note.trim() } : {}),
    };
    try {
      await queue.add('shift_production', {
        method: 'POST',
        path: api.shiftPath,
        body: input,
        label: t('shift.label', { product: product.name, quantity: formatQuantity(made, lang), uom }),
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
      gap={14}
      header={header}
      footer={
        <>
          <Notice icon="cloud-done-outline" message={t('shift.offlineOk')} />
          {error ? <Notice tone="problem" message={errorText(t, error)} /> : null}
          <Button label={t('shift.save')} onPress={save} loading={busy} />
        </>
      }>
      <PickerField
        label={t('shift.product')}
        icon="water-outline"
        options={form.products.map(p => ({ value: String(p.id), label: p.name }))}
        value={product ? String(product.id) : undefined}
        placeholder={t('common.choose')}
        onChange={value => { setProductId(value); setMaterials({}); setLot(undefined); setGaps({}); }}
        error={gaps.product ? t('shift.productMissing') : undefined}
        {...sheet('product')}
      />
      <PickerField
        label={t('shift.shift')}
        icon="time-outline"
        options={form.shift_names.map(name => ({ value: name, label: shiftName(name) }))}
        value={chosenShift}
        placeholder={t('common.choose')}
        onChange={setShift}
        {...sheet('shift')}
      />
      <PickerField
        label={t('shift.day')}
        icon="calendar-outline"
        options={recentDays(t, lang)}
        value={chosenDay}
        placeholder={t('common.choose')}
        onChange={setDay}
        {...sheet('day')}
      />
      <Stepper
        label={t('shift.good', { uom }).trim()}
        value={good}
        onChange={text => { setGood(text); setGaps(g => ({ ...g, good: false })); }}
        error={gaps.good ? t('shift.goodMissing', { uom }) : undefined}
      />
      {/* In sachets, not bags, whatever the product's unit: the server stores
          rejected_sachets and works out waste from it, 30 to a bag. */}
      <Stepper label={t('shift.rejected')} value={rejected} onChange={setRejected} size="small" />
      {product?.components.length ? (
        <>
          <Heading>{t('shift.materials')}</Heading>
          {product.components.map(component => (
            <TextField
              key={component.product_id}
              label={component.name}
              value={materials[component.product_id] ?? ''}
              onChangeText={text => {
                setMaterials(m => ({ ...m, [component.product_id]: amountInput(text) }));
                setGaps(g => ({ ...g, materials: g.materials?.filter(id => id !== component.product_id) }));
              }}
              keyboardType="decimal-pad"
              placeholder="0"
              suffix={component.uom}
              error={gaps.materials?.includes(component.product_id) ? t('shift.materialMissing') : undefined}
            />
          ))}
        </>
      ) : null}
      {film ? (
        <PickerField
          label={t('shift.lot', { name: film.name })}
          icon="pricetag-outline"
          options={film.lots.map(l => ({ value: String(l.id), label: l.name }))}
          value={lot}
          placeholder={t('common.choose')}
          onChange={value => { setLot(value); setGaps(g => ({ ...g, lot: false })); }}
          error={gaps.lot ? t('expense.missingChoice') : undefined}
          {...sheet('lot')}
        />
      ) : null}
      <TextField label={`${t('shift.note')} ${t('common.optional')}`} value={note} onChangeText={setNote} maxLength={500} multiline />
    </Screen>
  );
}
