import appConfig from '../app.config';

// Why: the Firebase file reaches the Android build only through the EAS file
// variable, and a build without it still works (owner, 2026-12-31; AGENTS.md:
// no Firebase files in the repository).
const base = { name: 'DEKA', slug: 'deka-mobile', android: { package: 'com.deka.erp' } };

afterEach(() => { delete process.env.GOOGLE_SERVICES_JSON; });

it('builds without the Firebase file when the variable is missing', () => {
  const config = appConfig({ config: base } as never);
  expect(config.android).toEqual({ package: 'com.deka.erp' });
});

it('points Android at the file EAS hands over', () => {
  process.env.GOOGLE_SERVICES_JSON = '/tmp/eas/google-services.json';
  const config = appConfig({ config: base } as never);
  expect(config.android?.googleServicesFile).toBe('/tmp/eas/google-services.json');
  expect(config.android?.package).toBe('com.deka.erp');
});
