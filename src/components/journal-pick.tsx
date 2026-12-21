import { useTranslation } from 'react-i18next';

import type { Journal } from '@/lib/api';

import { Notice } from './notice';
import { Segmented } from './segmented';

/** The journal a person picked, or the only one there is (lead, §8a: journals come from form-options). */
export const pickedJournal = (journals: Journal[], chosen: number | undefined) =>
  journals.length === 1 ? journals[0].id : journals.find(j => j.id === chosen)?.id;

// Where the cash goes is the office's choice from DEKA's own journals; with one
// journal there is nothing to choose, so nothing is shown (lead, 2026-12-21).
export function JournalPick({ journals, value, onChange, missing }: { journals: Journal[]; value: number | undefined; onChange: (id: number) => void; missing?: boolean }) {
  const { t } = useTranslation();
  const notice = missing ? <Notice tone="problem" message={t('gate.journalMissing')} /> : null;
  if (journals.length < 2) return notice;
  return (
    <>
      <Segmented label={t('gate.journal')} options={journals.map(j => ({ value: String(j.id), label: j.name, tone: 'neutral' as const }))} value={value ? String(value) : undefined} onChange={id => onChange(Number(id))} />
      {notice}
    </>
  );
}
