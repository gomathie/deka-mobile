import type { ConfigContext, ExpoConfig } from '@expo/config';

// Push alerts (owner, 2026-12-31: "yes, now"). Firebase's project files,
// google-services.json (Android) and GoogleService-Info.plist (iPhone), must
// never be committed (AGENTS.md: no Firebase files in the repository), so EAS
// hands them over as file variables, GOOGLE_SERVICES_JSON and
// GOOGLE_SERVICE_INFO_PLIST. Without them (Metro, Jest, a build before the
// owner uploads them) the app builds as before.
//
// The server sends only through FCM HTTP v1 (lead, 2026-12-31), so iPhone
// needs a Firebase token too: with both files, the build adds React Native
// Firebase (its docs: iOS frameworks "dynamic", never "static") and the
// iPhone push entitlement. With only the Android file, Android still gets its
// FCM token through expo-notifications.
export default ({ config }: ConfigContext): ExpoConfig => {
  const android = process.env.GOOGLE_SERVICES_JSON;
  const ios = process.env.GOOGLE_SERVICE_INFO_PLIST;
  const base = config as ExpoConfig;
  const firebase = Boolean(android && ios);
  return {
    ...base,
    android: { ...base.android, ...(android ? { googleServicesFile: android } : {}) },
    ios: {
      ...base.ios,
      ...(ios ? { googleServicesFile: ios } : {}),
      ...(firebase
        ? {
            entitlements: { ...base.ios?.entitlements, 'aps-environment': 'production' },
            infoPlist: { ...base.ios?.infoPlist, UIBackgroundModes: ['remote-notification'] },
          }
        : {}),
    },
    plugins: [
      ...(base.plugins ?? []),
      ...(firebase ? ['@react-native-firebase/app', ['expo-build-properties', { ios: { useFrameworks: 'dynamic' } }] as [string, unknown]] : []),
    ],
  };
};
