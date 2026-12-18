import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/card';
import { Ionicons } from '@/components/icon';
import { Screen } from '@/components/screen';
import { EmptyState } from '@/components/state-views';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { splitAreas } from '@/lib/areas';
import { useApp } from '@/state/app';

// Everything this person may do, in one place (the owner kept this screen,
// 2026-12-19). An area with its own menu in the bar is listed here too, so
// "everything" stays true.

export default function Work() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { access } = useApp();
  const { areas } = splitAreas(access);

  return (
    <Screen>
      <View style={styles.heading}>
        <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">{t('work.title')}</Text>
        <Text style={[styles.sub, { color: colors.textSecondary }]}>{t('work.subtitle')}</Text>
      </View>
      {areas.length === 0 ? (
        <EmptyState icon="grid-outline" title={t('common.nothingHere')} message={t('work.nothing')} />
      ) : (
        <View style={styles.grid}>
          {areas.map(area => (
            <Card key={area.key} style={styles.tile} onPress={() => router.push(area.key === 'expenses' ? '/expense' : `/${area.key}`)}>
              <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name={area.icon} size={22} color={colors.primary} />
              </View>
              <Text style={[styles.label, { color: colors.text }]}>{t(`work.areas.${area.key}`)}</Text>
            </Card>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 4 },
  title: { fontSize: 28, fontWeight: '800', letterSpacing: -1 },
  sub: { fontSize: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  tile: { width: '47.5%', flexGrow: 1, gap: Spacing.sm, minHeight: 112 },
  icon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 14.5, fontWeight: '800', flex: 1 },
});
