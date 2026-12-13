# SSS call sheets

Static site on GitHub Pages (call.sendshootsend.com). Day content lives in Firestore, not in this repo.

- `/admin/` – sign in with the SSS Google account to create shoots and days, link shotlists and send links.
- `/s/?<dayId>` – the crew page. Reads one published day from Firestore and keeps a copy for no-signal use.
- `/demo/`, `/test/` – static demo pages with made-up data.
- `assets/sheet.js`, `assets/sheet.css` – shared call sheet renderer and styles. `assets/config.js` – public Firebase config.
- `sw.js` – offline support for the crew page.

When you change `assets/`, bump the `?v=` on every page that loads it (`s/`, `demo/`, `test/`, `admin/`) so phones pick up the new files.

The repo is public: never commit client-confidential content.
