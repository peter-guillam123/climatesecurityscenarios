# The year is 2031

A playable climate security scenario. Europe has just come through a winter
nobody thought possible, and you have a seat on the task force that has to
decide what to do about it.

It is an unofficial, non-commercial retelling of
[*Gaming Overshoot*](https://www.scri.org.uk/resilience-games), a report on
scenario exercises run in late 2026 by the Strategic Climate Risks Initiative,
the University of Exeter and the UCL Climate Action Unit. The scenario is a
worst case, written to test responses. It is not a prediction.

## Run it

There is no build step. Serve the folder and open it:

```bash
python3 -m http.server 8000
```

Then go to `http://localhost:8000`.

## What's where

- `js/content.js` holds everything quoted from the report
- `js/screens.js` holds the screens and the linking copy
- `js/globe.js` draws the globe and the current
- `tools/` rebuilds the map data and the bundled map library (pnpm)

`about.html` says how it was made and keeps a diary of changes.

## Credit

Laybourn L, Cox T, Abrams J F, Milkoreit M, Jonusas D, De Meyer K (2026)
*Gaming Overshoot: Insights from scenario exercising acute climate-security
risks.* Used under
[CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). The authors
did not make this and have not endorsed it.

Map data: Natural Earth, via world-atlas. Fonts: Instrument Serif and IBM Plex,
both under the SIL Open Font License.
