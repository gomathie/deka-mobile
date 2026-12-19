import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { Screen } from '@/components/screen';
import { EmptyState } from '@/components/state-views';
import { Text } from '@/components/text';
import { WorkGrid } from '@/components/work-grid';
import { splitAreas } from '@/lib/areas';
import { useApp } from '@/state/app';

// Everything this person may do, in one place (the owner kept this screen,
// 2026-12-19). An area with its own menu in the bar is listed here too, so
// "everything" stays true.
export default function Work() {
  const { t } = useTranslation();
  const { access } = useApp();
  const { areas } = splitAreas(access);
  return (
    <Screen>
      <Text size={34} weight={600} face="title" accessibilityRole="header" style={styles.title}>{t('work.title')}</Text>
      {areas.length ? <WorkGrid areas={areas} /> : <EmptyState icon="grid-outline" title={t('common.nothingHere')} message={t('work.nothing')} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginHorizontal: 6 },
});
