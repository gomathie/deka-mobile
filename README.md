# DEKA mobile

Use Node 22.15 or later in the 22 series. Run `npm ci`, then `npm start`.
The current Expo routes still show the prototype. The session client runs separately in tests.

Run `npm run lint`, `npm run typecheck`, `npm test -- --ci --runInBand` and
`npm run test:integration`. The last command starts a synthetic HTTP server
on a temporary loopback port and closes it after the tests.

For a local session integration, pass the local URL ending in `/admin/api/v1`
to nativeSession. Use a seeded local DEKA instance only. The app still needs
the session provider wired into Router before switching the UI through .env.
Use synthetic data throughout.
