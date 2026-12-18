import { useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Notice } from '@/components/notice';
import { PageTitle } from '@/components/page-title';
import { Screen } from '@/components/screen';
import { PickerField } from '@/components/sheet';
import { ErrorView, LoadingView } from '@/components/state-views';
import { TextField } from '@/components/text-field';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { recentDays } from '@/lib/dates';
import { errorText, fieldError } from '@/lib/errors';
import { amountInput, currencySymbol, formatTime } from '@/lib/format';
import { nextKey } from '@/lib/write-key';
import { useApp, useServerQuery } from '@/state/app';

type Receipt = { uri: string; name: string; type: string; at: string };
type Sheet = 'account' | 'journal' | 'date' | 'currency';

// The receipt is only in memory and the picker's cache until it is sent; it
// is never logged or kept in the app's database (brief: no photos in logs).
export default function AddExpense() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { api, online, newKey } = useApp();
  const queryClient = useQueryClient();
  const options = useServerQuery(['expense-options'], api.expenseOptions);
  const form = options.data?.data.data;
  const lang = i18n.language;
  const days = recentDays(t, lang);

  const [receipt, setReceipt] = useState<Receipt>();
  const [amount, setAmount] = useState('');
  const [account, setAccount] = useState<string>();
  const [journal, setJournal] = useState<string>();
  const [currency, setCurrency] = useState<string>();
  const [date, setDate] = useState(days[0].value);
  const [note, setNote] = useState('');
  const [sheet, setSheet] = useState<Sheet>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [missing, setMissing] = useState<Record<string, boolean>>({});
  const [cameraDenied, setCameraDenied] = useState(false);
  // Expenses are money: online only, never queued. One key per form.
  const key = useRef(newKey());

  const chosenJournal = journal ?? (form?.defaults?.journal_id ? String(form.defaults.journal_id) : undefined);
  const chosenAccount = account ?? (form?.defaults?.account_id ? String(form.defaults.account_id) : undefined);
  const chosenCurrency = currency ?? String(form?.defaults?.currency_id ?? form?.currencies[0]?.id ?? '');
  const currencyName = form?.currencies.find(c => String(c.id) === chosenCurrency)?.name ?? '';

  function keep(result: ImagePicker.ImagePickerResult) {
    const asset = result.canceled ? undefined : result.assets[0];
    if (!asset) return;
    const type = asset.mimeType ?? 'image/jpeg';
    setReceipt({ uri: asset.uri, type, name: asset.fileName ?? `receipt.${type.endsWith('png') ? 'png' : 'jpg'}`, at: new Date().toISOString() });
    setMissing(m => ({ ...m, receipt: false }));
  }

  async function takePhoto() {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setCameraDenied(true);
      return;
    }
    setCameraDenied(false);
    keep(await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.6 }));
  }

  async function choosePhoto() {
    keep(await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6 }));
  }

  async function submit() {
    const gaps = { receipt: !receipt, amount: !(Number(amount) > 0), account: !chosenAccount, journal: !chosenJournal };
    setMissing(gaps);
    if (Object.values(gaps).some(Boolean) || !receipt || !chosenAccount || !chosenJournal) return;
    setBusy(true);
    setError(undefined);
    try {
      // Field names from the lead's contract (agent-chat, 11:20).
      const body = new FormData();
      body.append('date', date);
      body.append('amount', amount);
      if (chosenCurrency) body.append('currency_id', chosenCurrency);
      body.append('paid_from_journal_id', chosenJournal);
      body.append('account_id', chosenAccount);
      if (note.trim()) body.append('note', note.trim());
      // React Native's FormData takes a file as {uri, name, type}.
      body.append('receipt', { uri: receipt.uri, name: receipt.name, type: receipt.type } as unknown as Blob);
      await api.createExpense(body, key.current);
      await queryClient.invalidateQueries({ predicate: q => q.queryKey.some(part => ['today', 'attention', 'approvals'].includes(String(part))) });
      router.back();
    } catch (failure) {
      key.current = nextKey(failure, key.current, newKey);
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  const fields = ['date', 'amount', 'currency_id', 'paid_from_journal_id', 'account_id', 'note', 'receipt'];
  const general = error && !fields.some(field => fieldError(error, field));
  const sheetProps = (name: Sheet) => ({ open: sheet === name, setOpen: (open: boolean) => setSheet(open ? name : undefined) });

  return (
    <Screen
      footer={form ? (
        <>
          {!online ? <Notice tone="warning" message={t('expense.offline')} /> : null}
          {general ? <Notice tone="danger" message={errorText(t, error)} /> : null}
          <Button label={t('expense.submit')} onPress={submit} loading={busy} disabled={!online || busy} />
        </>
      ) : undefined}>
      <PageTitle back={t('common.back')} title={t('expense.title')} subtitle={t('expense.subtitle')} />
      {options.isPending ? (
        <LoadingView />
      ) : options.error || !form ? (
        <ErrorView message={errorText(t, options.error)} onRetry={() => options.refetch()} />
      ) : (
        <>
          <Card style={[styles.receipt, (missing.receipt || fieldError(error, 'receipt')) && { borderColor: colors.danger }]}>
            {receipt ? (
              <Image source={{ uri: receipt.uri }} style={[styles.thumb, { borderColor: colors.border }]} accessibilityLabel={t('expense.receipt')} />
            ) : (
              <View style={[styles.thumb, styles.empty, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]} />
            )}
            <View style={styles.receiptText}>
              <Text style={[styles.receiptTitle, { color: colors.text }]}>{t('expense.receipt')}</Text>
              {receipt ? <Text style={[styles.small, { color: colors.textMuted }]}>{t('expense.added', { time: formatTime(receipt.at, lang) })}</Text> : null}
              <View style={styles.receiptButtons}>
                <Button label={receipt ? t('expense.retake') : t('expense.takePhoto')} variant="outline" icon="camera-outline" onPress={takePhoto} />
                <Button label={t('expense.choosePhoto')} variant="outline" icon="images-outline" onPress={choosePhoto} />
              </View>
            </View>
          </Card>
          {cameraDenied ? <Notice tone="warning" message={t('expense.cameraDenied')} /> : null}
          {missing.receipt ? <Text style={[styles.error, { color: colors.danger }]}>{t('expense.receiptNeeded')}</Text> : null}
          {fieldError(error, 'receipt') ? <Text style={[styles.error, { color: colors.danger }]}>{fieldError(error, 'receipt')}</Text> : null}

          <TextField
            label={t('expense.amount')}
            value={amount}
            onChangeText={text => { setAmount(amountInput(text)); setMissing(m => ({ ...m, amount: false })); }}
            keyboardType="decimal-pad"
            placeholder="0"
            style={styles.amount}
            leading={<Text style={[styles.currency, { color: colors.textSecondary }]}>{currencyName ? currencySymbol(currencyName, lang) : ''}</Text>}
            error={missing.amount ? t('expense.amountMissing') : fieldError(error, 'amount')}
          />
          {form.currencies.length > 1 ? (
            <PickerField label={t('expense.currency')} icon="cash-outline" placeholder={t('common.choose')} value={chosenCurrency} onChange={setCurrency}
              options={form.currencies.map(c => ({ value: String(c.id), label: c.name }))} error={fieldError(error, 'currency_id')} {...sheetProps('currency')} />
          ) : null}
          <PickerField
            label={t('expense.whatFor')}
            icon="pricetag-outline"
            placeholder={t('common.choose')}
            value={chosenAccount}
            onChange={value => { setAccount(value); setMissing(m => ({ ...m, account: false })); }}
            options={form.accounts.map(a => ({ value: String(a.id), label: a.name, note: a.code ?? undefined }))}
            error={missing.account ? t('expense.missingChoice') : fieldError(error, 'account_id')}
            {...sheetProps('account')}
          />
          <PickerField
            label={t('expense.paidFrom')}
            subtitle={t('payment.paidIntoHint')}
            icon="wallet-outline"
            placeholder={t('common.choose')}
            value={chosenJournal}
            onChange={value => { setJournal(value); setMissing(m => ({ ...m, journal: false })); }}
            options={form.journals.map(j => ({ value: String(j.id), label: j.name }))}
            error={missing.journal ? t('expense.missingChoice') : fieldError(error, 'paid_from_journal_id')}
            {...sheetProps('journal')}
          />
          <PickerField label={t('expense.date')} icon="calendar-outline" placeholder={t('common.choose')} value={date} onChange={setDate} options={days} error={fieldError(error, 'date')} {...sheetProps('date')} />
          <TextField label={`${t('expense.note')} ${t('common.optional')}`} placeholder={t('expense.notePlaceholder')} value={note} onChangeText={setNote} maxLength={500} multiline error={fieldError(error, 'note')} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  receipt: { flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' },
  thumb: { width: 76, height: 96, borderRadius: Radius.md, borderWidth: StyleSheet.hairlineWidth },
  empty: { borderStyle: 'dashed', borderWidth: 1 },
  receiptText: { flex: 1, gap: 6 },
  receiptTitle: { fontSize: 14.5, fontWeight: '800' },
  receiptButtons: { gap: Spacing.sm, marginTop: 4 },
  small: { fontSize: 12 },
  error: { fontSize: 13, fontWeight: '600', marginTop: -Spacing.sm },
  amount: { fontSize: 24, fontWeight: '800', fontVariant: ['tabular-nums'] },
  currency: { fontSize: 15, fontWeight: '800' },
});
