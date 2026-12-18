import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/badge';
import { Card } from '@/components/card';
import { Ionicons, type IconName } from '@/components/icon';
import { Screen } from '@/components/screen';
import { EmptyState } from '@/components/state-views';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Capabilities } from '@/lib/session';
import { useApp } from '@/state/app';

type Area = { key: 'invoices' | 'customers' | 'expenses' | 'stock' | 'transfers' | 'manufacturing' | 'quality' | 'procedures'; flag: keyof Capabilities; icon: IconName };

// Release 1 order in force (plan MA-A3): accounting, inventory, manufacturing,
// procedures. Each area shows only when the server's flag for it is true.
const AREAS: Area[] = [
  { key: 'invoices', flag: 'accounting', icon: 'receipt-outline' },
  { key: 'customers', flag: 'accounting', icon: 'people-outline' },
  { key: 'expenses', flag: 'expenses', icon: 'camera-outline' },
  { key: 'stock', flag: 'inventory', icon: 'barcode-outline' },
  { key: 'transfers', flag: 'transfers', icon: 'swap-horizontal-outline' },
  { key: 'manufacturing', flag: 'manufacturing', icon: 'water-outline' },
  { key: 'quality', flag: 'quality_check', icon: 'flask-outline' },
  { key: 'procedures', flag: 'procedures', icon: 'book-outline' },
];

export default function Work() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { access } = useApp();
  const areas = AREAS.filter(area => access[area.flag] === true);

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
            // Not tappable yet: these screens wait for the redone mockup's review
            // (lead, 2026-12-18). Marked plainly so nothing looks finished that is not.
            <Card key={area.key} style={styles.tile}>
              <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name={area.icon} size={22} color={colors.primary} />
              </View>
              <Text style={[styles.label, { color: colors.text }]}>{t(`work.areas.${area.key}`)}</Text>
              <Badge label={t('work.soon')} tone="neutral" />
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
  tile: { width: '47.5%', flexGrow: 1, gap: Spacing.sm, minHeight: 132 },
  icon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 14.5, fontWeight: '800', flex: 1 },
});
