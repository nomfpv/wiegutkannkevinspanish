# To do

Everything found in the December 2026 review of the site and the scripts. Ticked items are done.
Checked against the code on 23 December 2026; line numbers are from that state.

Suggested order: **A → C → B → D**. A and C fix problems, B is optional improvements, D needs C first.

## Decide first

- [x] **Easteregg dot:** stays out on purpose (decided 24 December 2026).
- [ ] **Impressum:** which name and contact details, if you want one? Whether you need one is a legal question (5).
- [ ] **Listen to these spots.** Until then their verdicts stay as they are.

| Episode | Time | Question |
|---|---|---|
| #347 | 2:07 | Kevin, or the translator app? "Bienvenidos", "Con" and "Y" only occur here. If it's the app: 69 → 66 words, 149 → 146 mentions |
| #403 | 1:00:32 | Is the second "Colonia" real? The subtitles say "seolonia" |
| #407 | intro | Is it Kevin? Someone called "Jo" seems to be named (not checked) |
| #425 | 56:45 | "Alemannia": Spanish or not? |
| #420 | 0:08 | "Ala Ketal": Kevin's "Hola, qué tal"? |

## A. Fix on the site

- [ ] **1. Share image.** `og.png` is from 12 August and shows 68 words, 128 mentions and 228 episodes. Now it's 69, 149 and 240. The old image is live too.
  - Run `npm run og`.
  - `scripts/og.mjs:175` uses the word count as cache key (`?v=69`). Use a hash of the image instead.
  - `scripts/deploy.ps1:54` and `:71` only warn about an outdated `app.js` or `og.png`. Abort instead.
- [ ] **2. Folgen numbers and labels** (`src/pages/Folgen.jsx`). `hatFund` (line 17) also counts episodes that only have a loanword.
  - Episodes without a new word: 213 → **223**.
  - "Längste Pause" says 90. The first 151 episodes, up to the first word in #339, are not a pause. The longest pause since then is **20 episodes** (#354 to #373). Show both separately.
  - The 10 loanword-only tiles are announced as "0 neue Wörter", 7 others as "1 neue Wörter" (line 95).
  - Ranges can mix a number and a date (line 168).
- [ ] **3. Wrong texts.**
  - "Jeder Treffer wurde von Hand zugeordnet" (`Wortschatz.jsx:98`, `EierAbschnitte.jsx:47`): 23 hits were assigned automatically.
  - "Ortsnamen und Feiertage zählen nicht" (`Wortschatz.jsx:107`): Alemania (4×) and Colonia (2×) do count.
  - `?` is only explained inside "Wie wird gezählt?". Make that easier to find, and explain `×2` on the Soundboard.
- [ ] **4. Soundboard** (`src/pages/Soundboard.jsx`).
  - The stop timer starts at the click, not when playback starts (line 186), so slow loading cuts the clip short. Stop at the real position.
  - After 1.5 s, buffering is reported as "Browser blockiert den Ton" (line 182).
  - No handling for deleted or blocked videos, or if YouTube doesn't load.
  - The time buttons are only 20 px high (line 280).
- [ ] **5. Privacy and notices.**
  - YouTube loads as soon as the Soundboard opens (line 135). Load it after the first click.
  - The site has no parody notice, although `PRODUCT.md` says the footer has one.
  - Add Datenschutz and, if wanted, Impressum. Cover YouTube, Umami and the page-view script on the live page that isn't in this project.
  - Correct `README.md`: it says 90 episodes, that every word links to its recording, that a human decides every hit, and that nothing loads from outside.
- [ ] **6. Eastereggs.**
  - `EierPunkt` (`Ostereier.jsx:354`) is deliberately not used. Don't put it back.
  - Clicking a word on a Soundboard tile starts a second player as well. Ignore clicks inside buttons in `aufKlick` (`Ostereier.jsx:288`).
  - The 95 quotes come from 32 moments. About 1 in 4 draws shows a moment twice. Pick one quote per moment.
  - The Reeze list contains "Al", which is German stammering. The text blames all 51 rejected hits on Dominik or guests, but some are Kinder Bueno, "To-Dos" or misheard German.
- [ ] **7. Accessibility.**
  - Every page has the same title.
  - Add a skip link, `aria-current` in the menu and status announcements on the Soundboard.
  - `lang="es"` is missing in "Häufigste Wörter" (`Home.jsx:259`), the chart readout and the Soundboard status.
- [ ] **8. Small visual bugs.**
  - `page-in` and `menu-in` (`app.jsx:296`, `:202`) have no CSS, so the transitions are missing.
  - The focus ring changes the shape of the theme switch and the episode tiles (`index.html:157`). Remove its `border-radius`.
  - 7 px gap between the header and the sticky Soundboard bar (`top-14`, line 205).

## B. Improve the site (optional)

- [ ] **9. Link words to recordings,** with shareable addresses such as `#/soundboard/<Wort>` and `#/folgen/f415`. The router already ignores a second part.
- [ ] **10. Home:** add a Soundboard button, rename "Neu" to "Zuletzt dazugekommen" (`Home.jsx:193`).
- [x] **11. Chart** (done 24 December 2026): the labels are 6 px in a 500 px wide window. Make it readable on phones and usable by touch and keyboard.
- [ ] **12. Projection:** it starts at the first episode, almost three years before the first word (`Home.jsx:44`). Start at the first word and show a range.

  | | Words per year | A1 | A2 | B1 | B2 |
  |---|---|---|---|---|---|
  | From the first episode (now) | 15.3 | 2055 | 2087 | 2153 | 2283 |
  | From the first word | 40.9 | 2037 | 2050 | 2074 | 2123 |

- [ ] **13. Show the 69 on Wortschatz.** On Folgen, mark the 5 episodes where Kevin only repeats known words (#424, #420, #407, #396, #351).
- [ ] **14. New section "Was die Untertitel verstanden haben",** showing how the subtitles garbled Kevin's Spanish.
- [ ] **15. "Papaplatte" in the page title** for search.
- [ ] **16. Load faster:** show the headline before the JavaScript runs, preload the two main fonts, remove word lists stored several times in `src/lib/data.js`, and load the quotes only with the Eastereggs on.

## C. Protect the data

- [ ] **17. Never lose verdicts** (`scripts/scan-podcast.mjs`).
  - It scans 90 episodes by default but rewrites the whole hits file, so older episodes and their verdicts are lost. Until this is fixed, always pass a `--limit` above the number of episodes, and back up `scripts/data/podcast-hits.json` first.
  - A failed subtitle download also drops that episode's hits.
  - If the old file can't be read, every hit silently becomes "auto". Abort instead.
  - `build-data.mjs` also defaults to 90 episodes, and counts without any speaker check if the file can't be read. Abort there too.
- [ ] **18. Match verdicts by time and text.** The key is "nth occurrence of the word", so one new hit can move verdicts to the wrong spot. A draft matched 305 of 305 hits on the existing data, but was never tested on a real rescan.
- [ ] **19. Subtitle cache.** It was in the temp folder (`kevin-es-cache`) and is gone, so all 240 episodes must be downloaded again. Move it to a permanent, git-ignored folder, retry failed downloads, and detect damaged files over 500 bytes.
- [ ] **20. Tests and checks.** There are no tests. `audit-clips.mjs` and `audit-fuzzy.mjs` pass without a cache; the fuzzy one even says it checked 240 episodes. Make them fail.
- [ ] **21. One subtitle parser.** Counting uses `toPlainText`, reviewing uses `toWordTimes`, so they can disagree.
- [ ] **22. One release command** for build, share image, checks and deploy. Also limit `npm run serve` to `127.0.0.1` (`scripts/serve.mjs:66`): it's open to the network and serves the whole project folder, including `DEPLOY.md`.

## D. Improve detection (after C)

- [ ] **23. Ignore punctuation inside phrases.** "Hola, qué tal" is counted as two entries, "Hola qué tal" as one.
- [ ] **24. Add** "Mirkulis", "Bombono de Gas" and "Tengo 29 años".
- [ ] **25. Stop false hits.** Loanwords trigger small words nearby (`scripts/lib/spanish.mjs:705`), so "Tapas gegessen und de" counts "De". Filter "Kinder Bueno" and "To-Dos".
- [ ] **26. Search by sound** for misheard Spanish, and remember rejected candidates.
- [ ] **27. Rescan everything and review the new hits.** This can change the 69.

## Leave alone

- **Automatic speaker detection:** the test version caught 10 of 51 rejected hits and wrongly flagged 4 of 95 confirmed ones.
- **Verdicts nobody has listened to.**
- **The 90-character rule** for small words near a Spanish word.

## Not proven yet

- How the Soundboard handles deleted or blocked videos in practice.
- How the chart behaves on a real phone.
- How much section D changes the 69.

## Before starting

- Run `npm ci`; `node_modules` isn't there.
- Run `npm run build` after code changes and `npm run og` after data changes.
- Don't leave `npm run dev` running: it overwrites the finished `app.js`.
- The live site is an older build than this folder. The only lasting text difference is the footer link.
