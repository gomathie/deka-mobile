import { useSegments } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Ionicons } from '@/components/icon';
import { NewSheet } from '@/components/new-sheet';
import { useTheme } from '@/hooks/use-theme';
import { AREAS, newActions, splitAreas } from '@/lib/areas';
import { queryClient, useApp } from '@/state/app';

const READS: Record<string, string[]> = { index: ['today', 'attention'], ...Object.fromEntries(AREAS.map(area => [area.key, area.reads])) };

// Screens under the bar stay open once visited, so opening one again would
// show what it read the first time. Ask again for anything older than the
// usual 30 seconds, and only for the screen being opened (mobile data).
function refresh(screen: string) {
  const names = READS[screen];
  if (names) void queryClient.refetchQueries({ type: 'active', stale: true, predicate: query => names.includes(String(query.queryKey[1])) });
}

// Five menus for everyone (owner, 2026-12-19, after Zoho Books): Home, the
// area this person uses most, New in the middle, Work for everything they may
// do, and More for settings. The area follows the server's flags, so a role
// without accounting gets production or stock there, not an empty place.
export default function TabsLayout() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { access, outbox } = useApp();
  const [adding, setAdding] = useState(false);
  const segments = useSegments() as string[];
  const refused = outbox.filter(item => item.state === 'refused').length;
  const { bar, areas } = splitAreas(access);
  const actions = newActions(access);
  const hidden = AREAS.filter(area => area !== bar);
  // A list opened from Work has no menu of its own: Work stays lit for it.
  const inWork = segments[1] === '(tabs)' && segments[2] !== bar?.key && areas.some(area => area.key === segments[2]);

  return (
    <>
      <Tabs
        // Back returns to the screen the person came from, not always Home.
        backBehavior="history"
        screenListeners={({ route }) => ({ focus: () => refresh(route.name) })}
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.tabInactive,
          tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
          tabBarLabelStyle: styles.label,
        }}>
        <Tabs.Screen
          name="index"
          options={{
            title: t('tabs.home'),
            tabBarIcon: ({ color, focused, size }) => <Ionicons name={focused ? 'home' : 'home-outline'} size={size} color={color as string} />,
          }}
        />
        {bar ? (
          <Tabs.Screen
            key={bar.key}
            name={bar.key}
            options={{
              title: t(`tabs.${bar.key}`),
              tabBarIcon: ({ color, focused, size }) => <Ionicons name={focused ? bar.active : bar.icon} size={size} color={color as string} />,
            }}
          />
        ) : null}
        <Tabs.Screen
          name="new"
          listeners={{ tabPress: event => { event.preventDefault(); setAdding(true); } }}
          options={{
            title: t('tabs.new'),
            href: actions.length ? undefined : null,
            tabBarIcon: () => (
              <View style={[styles.add, { backgroundColor: colors.primary }]}>
                <Ionicons name="add" size={24} color={colors.onPrimary} />
              </View>
            ),
          }}
        />
        <Tabs.Screen
          name="work"
          options={{
            title: t('tabs.work'),
            tabBarLabelStyle: [styles.label, inWork && { color: colors.primary }],
            tabBarIcon: ({ color, focused, size }) => (
              <Ionicons name={focused || inWork ? 'grid' : 'grid-outline'} size={size} color={inWork ? colors.primary : (color as string)} />
            ),
          }}
        />
        <Tabs.Screen
          name="more"
          options={{
            title: t('tabs.more'),
            tabBarBadge: refused || undefined,
            tabBarIcon: ({ color, focused, size }) => <Ionicons name={focused ? 'ellipsis-horizontal-circle' : 'ellipsis-horizontal-circle-outline'} size={size} color={color as string} />,
          }}
        />
        {hidden.map(({ key }) => (
          <Tabs.Screen key={key} name={key} options={{ href: null, popToTopOnBlur: key === 'customers' }} />
        ))}
      </Tabs>
      <NewSheet visible={adding} onClose={() => setAdding(false)} actions={actions} />
    </>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 11, fontWeight: '700' },
  add: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
