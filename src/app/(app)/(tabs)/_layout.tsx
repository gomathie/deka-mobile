import { Tabs } from 'expo-router/js-tabs';
import { useTranslation } from 'react-i18next';

import { Ionicons, type IconName } from '@/components/icon';
import { useTheme } from '@/hooks/use-theme';
import { useApp } from '@/state/app';

const TABS: { name: string; key: 'home' | 'approvals' | 'work' | 'more'; icon: IconName; active: IconName }[] = [
  { name: 'index', key: 'home', icon: 'home-outline', active: 'home' },
  { name: 'approvals', key: 'approvals', icon: 'checkmark-done-circle-outline', active: 'checkmark-done-circle' },
  { name: 'work', key: 'work', icon: 'grid-outline', active: 'grid' },
  { name: 'more', key: 'more', icon: 'ellipsis-horizontal-circle-outline', active: 'ellipsis-horizontal-circle' },
];

// Bottom navigation on every main screen (lead's review, 2026-12-18).
export default function TabsLayout() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { access, outbox } = useApp();
  const refused = outbox.filter(item => item.state === 'refused').length;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.tabInactive,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
      }}>
      {TABS.map(tab => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: t(`tabs.${tab.key}`),
            // The server decides who approves; the tab only hides when nothing can be approved.
            href: tab.key === 'approvals' && !(access.approvals?.length) ? null : undefined,
            tabBarBadge: tab.key === 'more' && refused ? refused : undefined,
            tabBarIcon: ({ color, focused, size }) => <Ionicons name={focused ? tab.active : tab.icon} size={size} color={color as string} />,
          }}
        />
      ))}
    </Tabs>
  );
}
