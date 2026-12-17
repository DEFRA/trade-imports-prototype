# trade-imports-prototype

The design prototype for the trade imports services: the CDP prototype template (GOV.UK Prototype Kit 14) with the content engine. Journeys are content in `content/<journey>/`; the engine in `app/lib/journey-engine/` turns them into pages.

Designers: read [DESIGNERS.md](./DESIGNERS.md). The content files are documented in [content/README.md](./content/README.md).

## Commands

| Command                        | What it does                                                                                                                                                                                           |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run dev`                  | The prototype on http://localhost:3000                                                                                                                                                                 |
| `npm run data:read-snapshot`   | Run by tim's take of a snapshot on the frontend's extracted tree: writes its stub data, and its own styles compiled against GOV.UK Frontend from the prototype, with its images, into an output folder |
| `npm run test:image`           | Builds the image and opens the prototype in it, on port 3058                                                                                                                                           |
| `npm run walkthrough`          | Walks every journey page by page and builds the demo page at /walkthroughs; `-- --handoff <tag>` walks one handoff; see docs/walkthroughs.md                                                           |
| `npm run walkthroughs:prepare` | Fetches the published demo page into `.walkthroughs/site`, which `/walkthroughs` serves                                                                                                                |
| `npm test`                     | Vitest unit tests                                                                                                                                                                                      |
| `npm run test:fit:ci`          | Playwright specs in `tests/e2e`, on `PORT` (default 3054)                                                                                                                                              |
| `npm run test:production`      | The published settings and the password challenge, on port 3056                                                                                                                                        |
| `npm run sync:upstream`        | Three-way merge of the content engine from DEFRA/content-driven-prototype                                                                                                                              |
| `npm run lift:heroku`          | Copies the Heroku prototype in, and records its commit in `heroku.json`                                                                                                                                |
| `npm run heroku-data:prepare`  | Fetches Heroku's postcode files at the commit `heroku.json` records                                                                                                                                    |
| `npm run format`               | Prettier                                                                                                                                                                                               |

## Rules

- Written copy is the content designer's. Do not change a `.md` file under `content/` unless the user asked for that change.
- Work goes into the latest version of a journey (the `homepage:` block's `family` and `version`). A lifted Heroku version's latest is the one `heroku.json` names.
- Tests read copy from `content/` through `tests/e2e/helpers/journey.js`; never spell a heading or error out in a spec.
- A change to the engine (`app/`, `scripts/`, workflows) gets unit tests. A change to `content/` only needs the content check.
- `upstream.json` lists the commit last taken from upstream and the paths `sync:upstream` does not merge.
- Start each day's work on a new branch cut from the latest main.
- Pull (`git pull --rebase origin main`) before every push.
- If a pull shows someone else changed a page you changed, stop and ask the user before resolving it.
- No new code outside the engine's own folders for one journey: a journey's own views go in `app/views/<journey>/` and its hooks in `app/lib/<journey>/`.
- The prototype runs no real frontend: a snapshot runs the real frontend's own tests once, outside the prototype, through tim capture. A snapshot is an ordinary content journey taken from a real frontend at a commit by `tim prototype snapshot` or the Take a snapshot page (`/tools/snapshot`), which runs it, and `snapshots/<journey>/snapshot.json` records it, and the take, the copy or a move writes it, never by hand; the take or a move writes the pictures in `snapshots/<journey>/pictures/`, never by hand. The take or a move writes `app/data/<journey>/` (the frontend's stub data at the commit) and `app/assets/<journey>/` (its own stylesheet and images), and never hand edit those. `tim prototype move` alone moves a journey onto a newer commit, in one commit, and alone writes `snapshots/<journey>/moves/` (each move's report and its kept pictures), never by hand; `tim prototype copy` does not take the original's reports. A frozen copy is the separate, handoff-dated copy of content at /handoffs. `tim prototype copy` alone writes a copy of a journey, whose record names `copiedFrom` and the same source commit, and `tim prototype not-built-yet`, `tim prototype move` and `tim prototype copy` (for the copy's own list) write `snapshots/<journey>/not-built-yet.json`; nobody edits either file by hand. A copy is never the newest snapshot of its frontend. `app/config/real-frontends.json` lists the journeys a snapshot can be taken from, the name the take writes as the journey's name and card title, and the commit each is pinned at. Prettier skips `snapshots/`. A snapshot journey's `app/lib/<journey>/hooks.js` is the take's and a move's too, and hands the journey `app/lib/snapshot-journeys/snapshot-view-hook.js`.
- Lifted Heroku data modules read through `app/lib/heroku/real-data.js`: the address book, transporters, origin countries and ports of entry from the newest animals snapshot, and each set's commodity groups from the newest snapshot of that set (live animals, germinal products); `scripts/lift-heroku/data-map.js` lists which Heroku data stays Heroku's and why.
- `.walkthroughs/` is never committed. Its demo page is served at `/walkthroughs`.
- `tim prototype handoff` alone writes `app/data/handoff-state/`. Never edit a file there by hand; see docs/handoff.md.
- `heroku.json` `demoStartPaths` is set by hand for each version and kept by `lift:heroku` while that version exists.
- `npm run lift:heroku` alone writes the lifted Heroku files, and keeps the hand-set `demoStartPaths` key of `heroku.json` as it is: `app/routes/heroku.js`, `app/lib/heroku/lifted/`, `app/views/heroku/`, `app/assets/javascripts/heroku/`, `app/assets/sass/heroku.scss`, `app/assets/images/` and `app/assets/data/`. A change to one is a transform in `scripts/lift-heroku/transforms.js` or a conversion, never a hand edit. Our own Heroku code is in `app/lib/heroku/`, outside `lifted/`. A converted Heroku page's template, hooks and page file are ours: its removed view is listed in `heroku.json` `converted`, and its shared behaviour stays Heroku's handler, called through the adapter by `app/lib/heroku/converted-versions.js`.
