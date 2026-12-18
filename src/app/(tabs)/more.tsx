import { StyleSheet, Text, View } from 'react-native';
import { router, type Href } from 'expo-router';

import { Avatar } from '@/components/avatar';
import { Badge } from '@/components/badge';
import { Card } from '@/components/card';
import { Ionicons, type IconName } from '@/components/icon';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { SectionHeader } from '@/components/section-header';
import { ErrorView, LoadingView } from '@/components/state-views';
import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useAsyncData } from '@/hooks/use-async-data';
import { useTheme } from '@/hooks/use-theme';
import { isMockMode } from '@/lib/api-client';
import { erpService } from '@/lib/erp-service';

interface ModuleLink {
  title: string;
  subtitle: string;
  icon: IconName;
  href: Href;
  tone: { bg: ThemeColor; fg: ThemeColor };
}

const MODULES: ModuleLink[] = [
  {
    title: 'Customers',
    subtitle: 'CRM, accounts & contacts',
    icon: 'people-outline',
    href: '/customers',
    tone: { bg: 'primarySoft', fg: 'primary' },
  },
  {
    title: 'HR & Staff',
    subtitle: 'Employees & departments',
    icon: 'person-add-outline',
    href: '/hr',
    tone: { bg: 'infoSoft', fg: 'info' },
  },
  {
    title: 'Projects',
    subtitle: 'Projects & tasks',
    icon: 'folder-open-outline',
    href: '/projects',
    tone: { bg: 'successSoft', fg: 'success' },
  },
  {
    title: 'Reports',
    subtitle: 'KPIs & business insights',
    icon: 'bar-chart-outline',
    href: '/reports',
    tone: { bg: 'warningSoft', fg: 'warning' },
  },
  {
    title: 'Settings',
    subtitle: 'Account, API & app',
    icon: 'settings-outline',
    href: '/settings',
    tone: { bg: 'surfaceAlt', fg: 'text' },
  },
];

export default function MoreScreen() {
  const { colors } = useTheme();
  const { data: profile, loading, refreshing, error, refresh, reload } = useAsyncData(
    erpService.getProfile,
  );

  if (loading && !profile) {
    return (
      <Screen>
        <LoadingView label="Loading profile…" />
      </Screen>
    );
  }

  if (error && !profile) {
    return (
      <Screen>
        <ErrorView message={error} onRetry={reload} />
      </Screen>
    );
  }

  if (!profile) return null;

  const mock = isMockMode();

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <ScreenHeader title="More" subtitle="All ERP modules" />

      <Card onPress={() => router.push('/settings')} style={styles.profileCard}>
        <Avatar initials={profile.initials} size={52} />
        <View style={styles.profileInfo}>
          <Text style={[styles.profileName, { color: colors.text }]}>{profile.name}</Text>
          <Text style={[styles.profileRole, { color: colors.textSecondary }]}>
            {profile.role} · {profile.department}
          </Text>
          <Text style={[styles.profileEmail, { color: colors.textSecondary }]}>{profile.email}</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
      </Card>

      <SectionHeader title="Modules" />
      <View style={styles.moduleGrid}>
        {MODULES.map((module) => (
          <Card key={String(module.href)} onPress={() => router.push(module.href)} style={styles.moduleCard}>
            <View style={[styles.moduleIcon, { backgroundColor: colors[module.tone.bg] }]}>
              <Ionicons name={module.icon} size={22} color={colors[module.tone.fg]} />
            </View>
            <Text style={[styles.moduleTitle, { color: colors.text }]}>{module.title}</Text>
            <Text style={[styles.moduleSubtitle, { color: colors.textSecondary }]}>
              {module.subtitle}
            </Text>
          </Card>
        ))}
      </View>

      <Card style={styles.infoCard}>
        <View style={styles.infoRow}>
          <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Data source</Text>
          <Badge label={mock ? 'Mock data' : 'Live API'} tone={mock ? 'warning' : 'success'} size="md" />
        </View>
        <View style={[styles.infoDivider, { backgroundColor: colors.border }]} />
        <Text style={[styles.version, { color: colors.textSecondary }]}>
          Deka ERP · Version 1.0.0
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  profileInfo: {
    flex: 1,
    gap: 2,
  },
  profileName: {
    fontSize: 17,
    fontWeight: '700',
  },
  profileRole: {
    fontSize: 13,
    fontWeight: '500',
  },
  profileEmail: {
    fontSize: 12,
  },
  moduleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  moduleCard: {
    width: '48%',
    flexGrow: 1,
    gap: Spacing.sm,
    minHeight: 124,
  },
  moduleIcon: {
    width: 42,
    height: 42,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  moduleTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  moduleSubtitle: {
    fontSize: 12,
    lineHeight: 16,
  },
  infoCard: {
    gap: Spacing.md,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  infoLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  infoDivider: {
    height: StyleSheet.hairlineWidth,
  },
  version: {
    fontSize: 12,
    textAlign: 'center',
  },
});
