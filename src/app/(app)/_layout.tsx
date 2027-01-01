import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import { useEffect } from 'react';

import { useTheme } from '@/hooks/use-theme';
import { registerForPush } from '@/lib/push';
import { pushMatchesCompany, routeForPush, type PushData } from '@/lib/push-route';
import { useApp } from '@/state/app';

export default function SignedInLayout() {
  const { colors } = useTheme();
  const { api, company } = useApp();
  const lastResponse = Notifications.useLastNotificationResponse();

  // Register whenever a company is open, not only when `/me` says push: the
  // server turns `push` true only once this phone has a device (dekaerp
  // 28a15d5ae), so waiting for it would never register. registerForPush
  // asks permission and does nothing on a build without push.
  useEffect(() => {
    if (company) void registerForPush(api, company.id);
  }, [api, company]);

  // Tapping an alert opens its screen, only one of the app's own, in this company.
  useEffect(() => {
    const data = lastResponse?.notification.request.content.data as PushData | undefined;
    if (!lastResponse || !pushMatchesCompany(data, company?.id)) return;
    router.push(routeForPush(data) as never);
  }, [lastResponse, company?.id]);

  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />;
}
