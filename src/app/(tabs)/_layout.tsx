import { Tabs } from 'expo-router';

import { Ionicons, type IconName } from '@/components/icon';
import { useTheme } from '@/hooks/use-theme';

interface TabConfig {
  name: string;
  title: string;
  icon: IconName;
  iconActive: IconName;
}

const TABS: TabConfig[] = [
  { name: 'index', title: 'Dashboard', icon: 'grid-outline', iconActive: 'grid' },
  { name: 'inventory', title: 'Inventory', icon: 'cube-outline', iconActive: 'cube' },
  { name: 'sales', title: 'Sales', icon: 'cart-outline', iconActive: 'cart' },
  { name: 'invoices', title: 'Invoices', icon: 'receipt-outline', iconActive: 'receipt' },
  {
    name: 'more',
    title: 'More',
    icon: 'ellipsis-horizontal-circle-outline',
    iconActive: 'ellipsis-horizontal-circle',
  },
];

export default function TabsLayout() {
  const { colors } = useTheme();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.tabInactive,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}>
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ color, focused, size }) => (
              <Ionicons name={focused ? tab.iconActive : tab.icon} size={size} color={color} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
