# trade-imports-prototype

The design prototype for the trade imports services: the CDP prototype template (GOV.UK Prototype Kit 14) with the content engine. Journeys are content in `content/<journey>/`; the engine in `app/lib/journey-engine/` turns them into pages.

Designers: read [DESIGNERS.md](./DESIGNERS.md). The content files are documented in [content/README.md](./content/README.md).

## Commands

| Command                        | What it does                                                                                                                                                              |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                  | The prototype on http://localhost:3000 with each pinned real frontend behind it                                                                                           |
| `npm run overlay:new -- <set>` | Pins a real journey at its latest main commit, or its branch head while the set is not on main; a changed pin also syncs that set's data                                  |
| `npm run data:sync`            | Reads the real frontends' stub data into `app/data/<frontend>/` and records the commits; `--check` lists drift, `--push` opens a pull request                             |
| `npm run dev:kit-only`         | The prototype on http://localhost:3000 with no real frontends                                                                                                             |
| `npm run test:base`            | The real frontends behind the prototype, on port 3057                                                                                                                     |
| `npm run test:image`           | Builds the image and opens a real journey in it, on port 3058                                                                                                             |
| `npm run walkthrough`          | Walks every journey page by page and builds the demo page at /walkthroughs; `-- --handoff <tag> --set <set>` walks one handoff; see docs/walkthroughs.md                  |
| `npm run test:handoff`         | Walks a handoff, captures the real plants frontend through the prototype and assembles both into a scratch workarea; local only, needs the workspace; see docs/handoff.md |
| `npm run walkthroughs:prepare` | Fetches the published demo page into `.walkthroughs/site`, which `/walkthroughs` serves                                                                                   |
| `npm test`                     | Vitest unit tests                                                                                                                                                         |
| `npm run test:fit:ci`          | Playwright specs in `tests/e2e`, on `PORT` (default 3054)                                                                                                                 |
| `npm run test:production`      | The published settings and the password challenge, on port 3056                                                                                                           |
| `npm run sync:upstream`        | Three-way merge of the content engine from DEFRA/content-driven-prototype                                                                                                 |
| `npm run lift:heroku`          | Copies the Heroku prototype in, and records its commit in `heroku.json`                                                                                                   |
| `npm run heroku-data:prepare`  | Fetches Heroku's postcode files at the commit `heroku.json` records                                                                                                       |
| `npm run format`               | Prettier                                                                                                                                                                  |

## Rules

- Written copy is the content designer's. Do not change a `.md` file under `content/` unless the user asked for that change.
- Work goes into the latest version of a journey (the `homepage:` block's `family` and `version`). A lifted Heroku version's latest is the one `heroku.json` names.
- Tests read copy from `content/` through `tests/e2e/helpers/journey.js`; never spell a heading or error out in a spec.
- A change to the engine (`app/`, `scripts/`, workflows) gets unit tests. A change to `content/` only needs the content check.
- `upstream.json` lists the commit last taken from upstream and the paths `sync:upstream` does not merge.
- Start each day's work on a new branch cut from the latest main.
- Pull (`git pull --rebase origin main`) before every push.
- If a pull shows someone else changed a page you changed, stop and ask the user before resolving it.
- No new code outside the engine's own folders for one journey: a journey's own views go in `app/views/<journey>/` and its hooks in `app/lib/<journey>/`, except an overlay's taken and new custom pages, whose templates live in `overlays/<set>/views/`.
- An overlay pin in `overlays/<set>/overlay.json` is a full 40-character commit, never a branch name. `npm run overlay:new` pins an overlay, and `tim prototype pin-bump <set>` moves a running prototype with taken pages to a newer commit.
- `tim prototype take` and `let-go` write and remove a taken page's page file, base record, template and journey.yaml entry. `take` also writes `overlays/<set>/requirements.json`, and the base record holds the export that `pin-bump` merges against. Add placeholders and new pages in the overlay's `journey.yaml`.
- `tim prototype adopt <overlay> <journey>` moves a content journey onto an overlay: pages that match a real page become taken pages, the rest become new pages, and pages with no change since the port return to the real page. It writes a list first and changes nothing until run again with `--confirm <list id>`.
- `tim prototype pin-bump` moves an overlay's pin while the prototype runs. It rewrites the taken pages' page files and base records, `requirements.json`, `pin-bump.json` and `pin-bump.md`. An overlay's `ledger.json` is runtime state and is gitignored.
- Research mode is the `researchMode` flag in `overlays/<set>/overlay.json`: with it on, a taken check answers page hides the placeholder rows the ledger lists as answered by the prototype.
- A live-data page (one in its set's `liveDataPages` in `app/config/real-frontends.json`, or the set's hub) is taken custom, and its template gets `liveData`.
- `npm run data:sync` alone writes `app/data/<frontend>/`, and each folder's `record.json` names the commits it was read at. Never hand edit a file there. Lifted Heroku data modules read it through `app/lib/heroku/real-data.js`; `scripts/lift-heroku/data-map.js` lists which Heroku data stays Heroku's and why.
- `.walkthroughs/` is never committed. Its demo page is served at `/walkthroughs`.
- `tim prototype handoff` alone writes `app/data/handoff-state/`. Never edit a file there by hand; see docs/handoff.md.
- `heroku.json` `demoStartPaths` is set by hand for each version and kept by `lift:heroku` while that version exists.
- `npm run lift:heroku` alone writes the lifted Heroku files, and keeps the hand-set `demoStartPaths` key of `heroku.json` as it is: `app/routes/heroku.js`, `app/lib/heroku/lifted/`, `app/views/heroku/`, `app/assets/javascripts/heroku/`, `app/assets/sass/heroku.scss`, `app/assets/images/` and `app/assets/data/`. A change to one is a transform in `scripts/lift-heroku/transforms.js` or a conversion, never a hand edit. Our own Heroku code is in `app/lib/heroku/`, outside `lifted/`. A converted Heroku page's template, hooks and page file are ours: its removed view is listed in `heroku.json` `converted`, and its shared behaviour stays Heroku's handler, called through the adapter by `app/lib/heroku/converted-versions.js`.
