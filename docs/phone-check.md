# Phone check: what to try on a real phone

For Mathias. About 30 minutes. On the iPhone now, on an Android phone later:
the same list, and steps marked "Android" only there. The design is finished
only when this list is done: a computer cannot show these things.

Everything here uses made-up companies and money. Nothing reaches a client.

## Before you start

1. Put the phone and this computer on the same Wi-Fi.
2. Install **Expo Go** from the App Store (Android: Play Store). If it says
   the project needs another version, tell the app agent.
3. Find the computer's Wi-Fi address: in a terminal, `ipconfig`, the line
   "IPv4 Address" under "Wireless LAN adapter Wi-Fi" (on 26 December it was
   `192.168.0.102`; it changes with the network).
4. iPhone: type `exp://192.168.0.102:8083` in Safari's address bar, with the
   address from step 3, and agree to open Expo Go. If the iPhone asks about
   devices on your local network, tap Allow. Android: enter the same address
   in Expo Go. The first opening takes up to a minute. The app finds the
   made-up server by itself, at the same address. If it does not open, the
   two servers are not running: ask the app agent. If they run and the phone
   still cannot connect, Windows is blocking it (22 December): set the Wi-Fi
   to **Private** (Settings, Network & internet, Wi-Fi, the network, Network
   profile type), then once, in PowerShell as administrator:
   `New-NetFirewallRule -DisplayName "DEKA dev (Metro, stand-in)" -Direction Inbound -Protocol TCP -LocalPort 8083,8787 -Action Allow -Profile Private`
   Port 8083 is the copy of Metro started in your own terminal. Port 8084 is
   the app agent's copy that talks to the real DEKA, test company only: not
   for this list.
5. The password is always `example-only`. The names are:
   - `owner`: everything, one company
   - `office`: two companies, no factory work
   - `operator`: factory work only

Write what is wrong next to the number, with a screenshot if you can. "Fine"
is also useful.

## A. First look (sign in as `owner`)

- [ ] 1. Sign in. The DEKA logo is sharp and the letters are the DEKA letters.
- [ ] 2. Home shows today's sales in large figures. Nothing is cut off at the
  top, under the camera or the clock, or at the bottom, under the line
  (iPhone) or the buttons (Android) of the phone itself.
- [ ] 3. Tap each menu at the bottom: Home, Invoices, New, Work, More. You hit
  the right one each time.
- [ ] 4. Scroll Home and Work up and down. It moves smoothly.
- [ ] 5. Take the phone outside, in the sun. You can read the grey text, and
  tell Overdue, Unpaid and Paid apart.
- [ ] 6. Turn on dark mode in the phone's settings. Look at Home, one invoice
  and Work again.
- [ ] 7. Set the phone's text to its largest size. Titles and buttons still
  fit. Set it back.

## B. Money

- [ ] 8. Invoices, then Lagoon Traders INV/2026/1046. View PDF opens a page,
  Share opens the phone's share list, Call opens the dialler with a number.
  The number is made up: do not call it.
- [ ] 9. Record payment. The keyboard does not cover the amount or the button.
  Type more than is due: a note says the rest stays as the customer's credit.
- [ ] 10. Save it. The invoice then shows the new state.
- [ ] 11. New, Add an expense, Take a photo. The camera opens, the picture
  shows, and "Change photo" replaces it. Save.

## C. Decisions

- [ ] 12. Work, Approvals, "Packing tape and boxes", Refuse. A sheet asks for
  a reason and says the order is cancelled. The keyboard does not cover the
  reason or the button. Tap Cancel: nothing changed.
- [ ] 13. Approve "Fuel for delivery van". It asks once more, then leaves the
  list.
- [ ] 14. "Van for site visit" has no Approve button, and says why.
- [ ] 15. With a sheet open, tap outside it. Only the sheet closes. Android:
  the phone's own Back button does the same.

## D. Stock and factory

- [ ] 16. On the computer, open `docs/phone-check-barcodes.svg` (it opens in the
  browser). On the phone: Work, Stock, the barcode button. Scan the codes from
  the computer's screen.
  - Packing tape: it shows two places.
  - Sachet film roll: it shows two lots in one place. "Count it" opens the
    product, where you choose the lot.
  - A shared code: it lists Packing tape and Pallet wrap, and you choose.
  - Not in DEKA: it says it does not know the code, and keeps working.
- [ ] 17. Packing tape shows what is there, what is reserved and what is
  available. Search for SF-500: it finds Sachet film roll, with two lots in
  one place. Tap the second lot: the count screen names that lot.
- [ ] 18. New, Record production. Choose Sachet water, fill in everything, and
  save. Use the plus and minus with work gloves if you have them.
- [ ] 19. Batch checks. LOT-205 says why it is held, LOT-204 does not. Mark one
  check as Fail: Release stays off.

## E. No connection

First open Packing tape, the invoice INV/2026/1048 and one procedure, so the
phone has a copy of them.

- [ ] 20. Turn on flight mode and make sure Wi-Fi is off. Do not close DEKA: in
  this trial it needs the computer to open again. A line at the top says
  there is no connection.
- [ ] 21. Count Packing tape and save. More, Waiting to send, shows it.
- [ ] 22. Open INV/2026/1048 and Record payment. It says a
  connection is needed, and nothing is kept.
- [ ] 23. Connect again. The count sends itself and leaves the list.
- [ ] 24. In flight mode again, the procedure you opened can still be read.

## F. Arabic

- [ ] 25. More, Language, العربية. Close DEKA fully and open it again. Text
  starts from the right and the back arrow points right.
- [ ] 26. Amounts read "GH₵ 2,450", not "₵GH". Titles such as LOT-204 sit on
  the right.
- [ ] 27. Change back to English, and close and open once more.

## G. Other people

- [ ] 28. Sign out, sign in as `operator`. Home shows factory work and no
  money. Production is in the bottom menu in place of Invoices.
- [ ] 29. Sign out, sign in as `office`. It asks which company. After
  you choose, the company's name on Home opens the choice again.

## What this check cannot show

Expo Go is a trial app, so these wait for the first real test build
(`docs/eas-setup.md`): the DEKA icon on the phone's screen, the DEKA opening
screen, and alerts.
