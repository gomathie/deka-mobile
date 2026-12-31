import appConfig from '../app.config';

// Why: the Firebase file reaches the Android build only through the EAS file
// variable, and a build without it still works (owner, 2026-12-31; AGENTS.md:
// no Firebase files in the repository).
const base = { name: 'DEKA', slug: 'deka-mobile', android: { package: 'com.deka.erp' } };

afterEach(() => { delete process.env.GOOGLE_SERVICES_JSON; delete process.env.GOOGLE_SERVICE_INFO_PLIST; });

it('builds without the Firebase file when the variable is missing', () => {
  const config = appConfig({ config: base } as never);
  expect(config.android).toEqual({ package: 'com.deka.erp' });
  expect(config.plugins ?? []).not.toContain("@react-native-firebase/app");
});

it('points Android at the file EAS hands over', () => {
  process.env.GOOGLE_SERVICES_JSON = '/tmp/eas/google-services.json';
  const config = appConfig({ config: base } as never);
  expect(config.android?.googleServicesFile).toBe('/tmp/eas/google-services.json');
  expect(config.android?.package).toBe('com.deka.erp');
});

// Lead, 2026-12-31: the server sends only through FCM, so iPhone needs
// Firebase Messaging; it goes in only when EAS gives both Firebase files, with
// dynamic frameworks (React Native Firebase docs: "static" breaks the build).
it('adds Firebase and the iPhone push entitlement only with both files', () => {
  process.env.GOOGLE_SERVICES_JSON = '/tmp/eas/google-services.json';
  expect(appConfig({ config: base } as never).plugins ?? []).not.toContain('@react-native-firebase/app');
  process.env.GOOGLE_SERVICE_INFO_PLIST = '/tmp/eas/GoogleService-Info.plist';
  const config = appConfig({ config: { ...base, plugins: ['expo-router'] } } as never);
  expect(config.ios?.googleServicesFile).toBe('/tmp/eas/GoogleService-Info.plist');
  expect(config.ios?.entitlements?.['aps-environment']).toBe('production');
  expect(config.plugins).toEqual(['expo-router', '@react-native-firebase/app', ['expo-build-properties', { ios: { useFrameworks: 'dynamic' } }]]);
});
