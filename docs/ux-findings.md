# UX findings (deka-mobile)

What could look better or be easier, recorded during every test session or
device check. One line each: date, screen, what was seen, suggestion.

- 2026-12-18 — Sign-in contract test. A refusal arrives inside errors.login. Show that field beside the credentials so people can correct them. No device review yet.
- 2026-12-18 — Sign-in, French. The hint "Saisissez votre e-mail ou nom d'utilisateur" wrapped to two lines in a 340 px field (mockup length check in headless Edge). Shortened to "Votre e-mail ou identifiant".
- 2026-12-18 — Work tab. Every area shows "Coming next" until 06 to 20 are reviewed; looks unfinished to the owner. Suggestion: once the first areas land, list only built areas and drop the label.
- 2026-12-18 — App icon and splash still use the old navy (#0B1F3A) while screens use the green (#167966). Suggestion: redraw the icon and splash in the green before the first preview build.
- 2026-12-18 — Mockup 18 (orders) and 15 (waiting list): product names cut off when the amount and unit sat on the right. Fixed in the mockup by putting the unit in the second line; the app's list rows should do the same.
- 2026-12-18 — Sign-in on Android (emulator, Expo Go). Renders as the mockup. Typing through adb on a starved emulator dropped characters ("owner" arrived as "o"); this is likely the emulator's lag, not the app. Recheck typing speed on a real low-end phone.
