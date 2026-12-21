import { useSegments } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BAR_HEIGHT, barBottom, BottomBar, type BarItem } from '@/components/bottom-bar';
import type { IconName } from '@/components/icon';
import { NewSheet } from '@/components/new-sheet';
import { BarSpace } from '@/components/screen';
import { AREAS, newActions, splitAreas } from '@/lib/areas';
import { queryClient, useApp } from '@/state/app';

const COUNTS = ['approvals', 'batches', 'attention'];
const READS: Record<string, string[]> = {
  index: ['today', ...COUNTS],
  work: COUNTS,
  ...Object.fromEntries(AREAS.map(area => [area.key, area.reads])),
};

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
  const { access, outbox } = useApp();
  const insets = useSafeAreaInsets();
  const [adding, setAdding] = useState(false);
  const segments = useSegments() as string[];
  const refused = outbox.filter(item => item.state === 'refused').length;
  const { bar, areas } = splitAreas(access);
  const actions = newActions(access);
  // A list opened from Work has no menu of its own: Work stays lit for it.
  const inWork = segments[1] === '(tabs)' && segments[2] !== bar?.key && areas.some(area => area.key === segments[2]);
  const bottom = barBottom(insets.bottom);

  return (
    <BarSpace.Provider value={bottom + BAR_HEIGHT + 16}>
      <Tabs
        // Back returns to the screen the person came from, not always Home.
        backBehavior="history"
        screenListeners={({ route }) => ({ focus: () => refresh(route.name) })}
        screenOptions={{ headerShown: false }}
        tabBar={({ state, emitter, navigateToTab }) => {
          const current = state.routes[state.index];
          const item = (name: string, label: string, icon: IconName, active: IconName, more: Partial<BarItem> = {}): BarItem => ({
            key: name,
            label,
            icon,
            active,
            on: current.name === name,
            onPress: () => {
              const route = state.routes.find(r => r.name === name);
              if (!route) return;
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (current.key !== route.key && !event.defaultPrevented) navigateToTab(route.key);
            },
            ...more,
          });
          const items = [
            item('index', t('tabs.home'), 'home-outline', 'home'),
            ...(bar ? [item(bar.key, t(`tabs.${bar.key}`), bar.icon, bar.active)] : []),
            item('work', t('tabs.work'), 'grid-outline', 'grid', { on: current.name === 'work' || inWork }),
            item('more', t('tabs.more'), 'ellipsis-horizontal', 'ellipsis-horizontal', { badge: refused, badgeLabel: t('offline.refusedBanner', { count: refused }) }),
          ];
          return <BottomBar items={items} bottom={bottom} add={actions.length ? { label: t('tabs.new'), onPress: () => setAdding(true) } : undefined} />;
        }}>
        <Tabs.Screen name="index" />
        <Tabs.Screen name="work" />
        <Tabs.Screen name="more" />
        <Tabs.Screen name="new" />
        {AREAS.map(({ key }) => <Tabs.Screen key={key} name={key} options={{ popToTopOnBlur: key === 'customers' }} />)}
      </Tabs>
      <NewSheet visible={adding} onClose={() => setAdding(false)} actions={actions} />
    </BarSpace.Provider>
  );
}
