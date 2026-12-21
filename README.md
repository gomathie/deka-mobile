# DEKA mobile

The DEKA app for phones (React Native with Expo SDK 58, TypeScript strict,
Expo Router, TanStack Query). The server is DEKA ERP (`../dekaerp`); the app
talks only to its `/admin/api/v1` API.

Rules for anyone working here: `AGENTS.md`. Where the work stands:
`docs/progress.md`.

## Run it

Use Node 22.15 or later in the 22 series.

```
npm ci
cp .env.example .env      # then set EXPO_PUBLIC_API_URL, see below
npm start                 # Expo dev server; press a for Android, w for web
```

The app needs a server address in `EXPO_PUBLIC_API_URL`, ending in
`/admin/api/v1`. Restart `npm start` after changing `.env`.

### Against the synthetic server (no DEKA needed)

```
npm run mock
```

starts a made-up DEKA on `http://127.0.0.1:8787/admin/api/v1`
(Northstar Logistics, Clearbrook Water; every name and figure is fictional).
Set `EXPO_PUBLIC_API_URL` to:

| Where the app runs | Address |
| --- | --- |
| Web (`w`) or iOS simulator | `http://127.0.0.1:8787/admin/api/v1` |
| Android emulator | `http://10.0.2.2:8787/admin/api/v1` |
| A phone on the same Wi-Fi | start with `MOCK_HOST=0.0.0.0 npm run mock`, then `http://{metro}:8787/admin/api/v1` |

`{metro}` stands for the address the phone used to open Metro, so the
address keeps working when the computer gets another one on the Wi-Fi. It
works only in development; a release build needs a written address.

Users, all with the password `example-only`:

| Sign in as | Sees |
| --- | --- |
| `owner` | One company, every area, today's figures and approvals |
| `office` | Two companies (the company picker), French by default |
| `operator` | The water factory only: production, procedures, stock |
| `driver` | The parked driver role (kept from the first fixture) |
| `loader` | Water factory gate: loading only |
| `guard` | Water factory gate: money held only |
| `supervisor` | Factory work, loading, gate sale, handover, and money recorded for a guard |
| `cashier` | Water factory gate: sale and handover |

`MOCK_DELAY=800 npm run mock` slows every answer, to see loading states.

### Against a local DEKA

Run DEKA from `../dekaerp` with seeded test data (never production, never a
real client's data), then set `EXPO_PUBLIC_API_URL` to its address, for
example `http://10.0.2.2:8000/admin/api/v1` from the Android emulator.
Endpoints the server has not built yet answer 404; the screens say so.
`docs/api-gaps.md` lists which exist.

## Checks

```
npm run lint
npm run typecheck
npm test -- --ci
npm run test:integration
```

`test:integration` starts the synthetic server on a free loopback port and
closes it after the tests. CI (`.github/workflows/ci.yml`) runs all four on
every push.

## Builds

Android test builds are made with EAS; what the owner sets up first is in
`docs/eas-setup.md`. No keys, tokens or Firebase files go in this
repository.
