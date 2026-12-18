import { router, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/card';
import { Ionicons, type IconName } from '@/components/icon';
import { Screen } from '@/components/screen';
import { EmptyState } from '@/components/state-views';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Capabilities } from '@/lib/session';
import { useApp } from '@/state/app';

type Area = { key: 'invoices' | 'customers' | 'expenses' | 'stock' | 'transfers' | 'manufacturing' | 'quality' | 'procedures'; flag: keyof Capabilities; icon: IconName; href: Href };

// Release 1 order in force (plan MA-A3): accounting, inventory, manufacturing,
// procedures. Each area shows only when the server's flag for it is true.
const AREAS: Area[] = [
  { key: 'invoices', flag: 'accounting', icon: 'receipt-outline', href: '/work/invoices' },
  { key: 'customers', flag: 'accounting', icon: 'people-outline', href: '/work/customers' },
  { key: 'expenses', flag: 'expenses', icon: 'camera-outline', href: '/expense' },
  { key: 'stock', flag: 'inventory', icon: 'barcode-outline', href: '/work/stock' },
  { key: 'transfers', flag: 'transfers', icon: 'swap-horizontal-outline', href: '/work/transfers' },
  { key: 'manufacturing', flag: 'manufacturing', icon: 'water-outline', href: '/work/orders' },
  { key: 'quality', flag: 'quality_check', icon: 'flask-outline', href: '/work/batches' },
  { key: 'procedures', flag: 'procedures', icon: 'book-outline', href: '/work/procedures' },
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
            <Card key={area.key} style={styles.tile} onPress={() => router.push(area.href)}>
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
