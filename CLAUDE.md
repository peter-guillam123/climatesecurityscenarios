# The year is 2031

Kind: Personal

A playable retelling of *Gaming Overshoot* (SCRI, University of Exeter, UCL
Climate Action Unit, 2026), a report on scenario exercises about the Atlantic
current (AMOC) weakening and shutting down. The reader sits on the task force
and plays the report's three rounds, then a debrief sets their calls against
what the real participants found.

Public: yes. Chris said so on 2 December 2026. Hosting is GitHub Pages.

## Rules for this project

- **Nothing invented.** Every fact, quote and figure comes from the report.
  Report text lives in `js/content.js`; anything marked verbatim there must
  stay word for word. The linking copy and the five questions put to the
  player are Chris's, and the page says so where it matters.
- **No computed win or loss.** The report records general insights, not game
  runs, and it has no model. Don't add scores, odds or endings. The tipping
  point stays unknown, as it does in the report.
- **Keep the label.** "A what-if scenario, not a prediction" stays on screen
  throughout the scenario.
- **Its own look.** Dark situation room: Instrument Serif headlines, IBM Plex
  Mono instruments, IBM Plex Sans body. Not the report's design, not the
  Guardian's.
- **Voice:** Chris's, per the global house style. Verbatim report text keeps
  its own punctuation.
- **Licence:** the report is CC BY-NC 4.0. Keep the credit and the
  "unofficial, non-commercial" line on the end screen and the About page.

## How it's built

No build step. Open `index.html` through any static server.

- `index.html`, `about.html`: the two pages
- `js/app.js`: moves between screens, runs the heads-up display
- `js/screens.js`: every screen, in order, with its copy
- `js/content.js`: text and data from the report
- `js/globe.js`: the canvas globe, the flowing current, the regions
- `js/pathways.js`: the tipping point chart
- `data/`, `vendor/`, `fonts/`: map data, the bundled map library, fonts.
  All served from this repo; the page calls no outside service.
- `tools/`: one-off scripts that make `data/` and `vendor/`. Uses pnpm with
  the supply-chain guard in `tools/.npmrc`.

Update the diary in `about.html` with each significant change.
