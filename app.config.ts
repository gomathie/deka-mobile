import type { ConfigContext, ExpoConfig } from '@expo/config';

// Push alerts (owner, 2026-12-31: "yes, now"). Android needs Firebase's
// google-services.json inside the build. It is a project file that must never
// be committed (AGENTS.md: no Firebase files in the repository), so EAS hands
// it over as a file variable, GOOGLE_SERVICES_JSON. Without it (Metro, Jest,
// a build before the owner uploads it) the app builds as before, without push.
export default ({ config }: ConfigContext): ExpoConfig => {
  const firebase = process.env.GOOGLE_SERVICES_JSON;
  return {
    ...(config as ExpoConfig),
    android: { ...config.android, ...(firebase ? { googleServicesFile: firebase } : {}) },
  };
};
