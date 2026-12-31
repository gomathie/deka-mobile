# Android test build: what the owner sets up

Written 2026-12-18 for Mathias. The app's build settings are ready in the
repository (`eas.json`, `app.json`). A test build needs a few accounts and
values that only you can create. Nothing secret goes in the repository.

## 1. Do this now: three steps

1. **Create the account** at https://expo.dev/signup, with a company e-mail
   address and in the company's name, not a personal one (plan MA-Q4).
2. **Sign in once on this computer.** Open a terminal in the `deka-mobile`
   folder and type:
   `npx eas-cli@latest login`
   Type the password there yourself. Never give it to an agent.
3. **Create the project.** In the same terminal:
   `npx eas-cli@latest init`
   Choose the company's account and answer yes.

Then tell the app agent "the Expo project exists". Step 3 writes the
project's id into `app.json`; the agent commits it. The id is not a secret.
Everything below can wait.

## 2. The server address, per build

The app reads the DEKA address from `EXPO_PUBLIC_API_URL`, ending in
`/admin/api/v1`. Set it as an EAS environment variable, not in a file:

```
npx eas-cli@latest env:create --environment preview --name EXPO_PUBLIC_API_URL --value https://<DEKA address>/admin/api/v1 --visibility plaintext
```

**Which server (owner, 2026-12-20):** the test build uses production, after
the next release. Testers sign in to **DEKA Demo Ghana (dry run)**, never to a
client's company; the owner gives the sign-ins. Do not set this address or
build before the lead writes in `docs/agent-chat.md` that the release is live.

## 3. Push alerts (optional for the first test build)

Without this, the app works but shows no alerts.

1. Create a Firebase project for DEKA (free), add an Android app with the
   package name in `app.json` (`com.deka.erp` today; change it before the
   first store listing if you want another one).
2. Download `google-services.json`. **Do not commit it.** Upload it as an
   EAS file variable:
   `npx eas-cli@latest env:create --environment preview --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json`
   `app.config.ts` already points the Android build at it.
   For iPhone (lead, 2026-12-31: FCM on both platforms), add an iOS app with
   the bundle id `com.deka.erp` in the same Firebase project, download
   `GoogleService-Info.plist` (do not commit it) and upload it the same way:
   `npx eas-cli@latest env:create --environment preview --name GOOGLE_SERVICE_INFO_PLIST --type file --value ./GoogleService-Info.plist`
   With both files the build adds Firebase Messaging. Then, in Firebase:
   Project settings, Cloud Messaging, upload the APNs key from the Apple
   Developer account. Firebase needs native code: push works only in an EAS
   build, never in Expo Go.
3. The DEKA server needs the Firebase service account key to send alerts
   (lead, 2026-12-18: phones register with `POST /me/devices`, but nothing
   is sent until this key exists). In the Firebase console: Project
   settings, Service accounts, "Generate new private key". Give the file to
   the lead by a private channel, never by e-mail or chat in clear, and
   never commit it to either repository.

## 4. Build and install

```
npx eas-cli@latest build --platform android --profile preview
```

EAS builds an APK and gives a link and a QR code. Open the link on an
Android phone (Android 8 or newer, plan MA-D8) and install. The first
install asks to allow installs from the browser.

This is for Android only. A test build for the iPhone needs a paid Apple
developer account; until then the iPhone uses Expo Go.

The signing key is created and kept by EAS (answer "yes" when asked to
generate a keystore). Do not download it into the repository.

## 5. Later, not now

- **Over-the-air fixes (EAS Update):** needs the `expo-updates` package and
  a runtime version; added when the first build is in people's hands.
- **Store listings:** Google Play organisation account (USD 25 once), privacy
  policy page (the landing site can host it), D-U-N-S number for Apple.
- **Error reports (Sentry, plan MA-D9):** its own Sentry project; the DSN is
  an EAS environment variable, never committed.

## Trying the app without any of this

On a computer: `npm run mock` (synthetic DEKA) and, in another terminal,
`npm start`. See `README.md`.
