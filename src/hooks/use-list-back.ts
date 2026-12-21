import { useTranslation } from 'react-i18next';

import { splitAreas, type Area } from '@/lib/areas';
import { useApp } from '@/state/app';

/** A list that has its own menu in the bottom bar needs no back button; one opened from Work does. */
export function useListBack(key: Area['key']) {
  const { t } = useTranslation();
  const { access } = useApp();
  return splitAreas(access).bar?.key === key ? undefined : t('common.back');
}
