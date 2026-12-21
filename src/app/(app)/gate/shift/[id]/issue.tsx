import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Header } from '@/components/header';
import { List, ListRow } from '@/components/list';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { ErrorView, LoadingView } from '@/components/state-views';
import { Stepper } from '@/components/stepper';
import { Text } from '@/components/text';
import { errorText } from '@/lib/errors';
import { formatQuantity } from '@/lib/format';
import { useApp, useServerQuery } from '@/state/app';

// Plan 13 §6.1: the office issues film rolls (by lot, so the kg is known)
// and outer bags to the operator. The server moves them to the production
// floor in one transfer; nothing is used yet. Several issues per shift are
// allowed. Online only.
export default function IssueMaterials() {
  const { t, i18n } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const shiftId = Number(id);
  const { api, online, newKey } = useApp();
  const queryClient = useQueryClient();
  const lang = i18n.language;
  const query = useServerQuery(['gate-materials'], api.materialOptions);
  const [operatorId, setOperatorId] = useState<number>();
  const [lots, setLots] = useState<number[]>([]);
  const [bags, setBags] = useState('');
  const [missing, setMissing] = useState<{ operator?: boolean; nothing?: boolean }>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const key = useRef(newKey());
  const back = <Header back={t('gate.shift.backShift')} />;

  if (query.isPending) return <Screen header={back}><LoadingView /></Screen>;
  if (query.error) return <Screen header={back}><ErrorView error={query.error} onRetry={() => query.refetch()} /></Screen>;
  const options = query.data!.data.data;

  async function save() {
    const gaps = { operator: !operatorId, nothing: !lots.length && !(Number(bags) > 0) };
    setMissing(gaps);
    if (gaps.operator || gaps.nothing) return;
    setBusy(true);
    setError(undefined);
    try {
      await api.issueMaterials(shiftId, { operator_id: operatorId, film_lot_ids: lots, outer_bags: Number(bags || 0) }, key.current);
      await queryClient.invalidateQueries({ predicate: q => q.queryKey.includes('gate-shift') });
      router.back();
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      gap={12}
      header={<Header back={t('gate.shift.backShift')} title={t('gate.shift.issue')} subtitle={t('gate.shift.issueSub')} />}
      footer={
        <>
          {!online ? <Notice tone="problem" message={t('gate.shift.needsNetwork')} /> : null}
          {error ? <Notice tone="problem" message={errorText(t, error)} /> : null}
          <Button label={t('gate.shift.issueSave')} icon="checkmark" onPress={save} loading={busy} disabled={!online} />
        </>
      }>
      <Text size={17} weight={600} accessibilityRole="header">{t('gate.shift.receivedBy')}</Text>
      <List>
        {options.operators.map(p => (
          <ListRow key={p.id} icon={p.id === operatorId ? 'checkmark-circle' : 'person-outline'} tone={p.id === operatorId ? 'good' : 'neutral'} title={p.name}
            accessibilityLabel={p.id === operatorId ? t('gate.money.chosen', { name: p.name }) : p.name}
            onPress={() => { setOperatorId(p.id); setMissing({ ...missing, operator: false }); }} />
        ))}
      </List>
      {missing.operator ? <Notice tone="problem" message={t('gate.shift.operatorMissing')} /> : null}
      <Text size={17} weight={600} accessibilityRole="header">{t('gate.shift.filmRolls')}</Text>
      <List>
        {options.film_lots.map(lot => {
          const on = lots.includes(lot.id);
          return (
            <ListRow key={lot.id} icon={on ? 'checkbox' : 'square-outline'} tone={on ? 'good' : 'neutral'} title={lot.lot}
              value={t('gate.shift.kg', { n: formatQuantity(lot.kg, lang) })}
              accessibilityLabel={on ? t('gate.money.chosen', { name: lot.lot }) : lot.lot}
              onPress={() => { setLots(on ? lots.filter(x => x !== lot.id) : [...lots, lot.id]); setMissing({ ...missing, nothing: false }); }} />
          );
        })}
      </List>
      <Stepper label={t('gate.shift.outerBags')} value={bags} size="big" onChange={text => { setBags(text); setMissing({ ...missing, nothing: false }); }} />
      {missing.nothing ? <Notice tone="problem" message={t('gate.shift.nothingIssued')} /> : null}
    </Screen>
  );
}
