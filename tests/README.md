# End-to-end tests

Playwright tests for the prototype: the app starts, every journey's first page loads, and the journey engine, the tools page, the design handoff and the research aids work.

## The real frontends

`npm run test:base` starts the prototype in production mode (port 3057) with each pinned frontend behind it. `npm run test:image` builds the Docker image and runs it (port 3058). Both need `git` and network access, and the first run prepares each pin. The tables under [What the specs cover](#what-the-specs-cover) say what each spec checks.

On a Mac, `npm run test:base` stops the machine sleeping until the run ends (`caffeinate -s -i`). A Mac left to idle sleep pauses the prototype, every real frontend and the browser together, so a run left unattended stalls for as long as each sleep lasts, and a real frontend that is starting when the Mac sleeps misses its start deadline.

## Running the tests

```bash
npm run test:fit:ci
```

Playwright starts its own server on `PORT` (default 3054, with browser sync off so it holds just that one port), so the dev server on 3000 can keep running. A test server left running there is reused outside CI.

- `npm run test:fit -- tests/e2e/smoke.spec.js`: one spec
- `npm run test:fit -- -g "start page"`: tests whose title matches
- `npm run test:fit -- --headed`: with a visible browser

The first time, install the browser with `npx playwright install chromium`.

## What the specs cover

| Spec                                   | What it checks                                                                                                                                                                                                                                       |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `heroku-routes.spec.js`                | Every GET route Heroku registers, in every mounted version, answers without a server error, every POST route under a converted version's base answers an empty form without one, and the Heroku index loads its stylesheet and script                |
| `real-data.spec.js`                    | The Heroku pages list the synced real data: the address book, transporters, origin countries and a commodity group's species                                                                                                                         |
| `sign-in-to-dashboard.spec.js`         | The Sign-in to dashboard pages: start, sign in (One Login, Government Gateway, Defra ID registration), the six import type layouts, dashboards, service updates, sign out                                                                            |
| `cross-journey-dashboard.spec.js`      | The Cross-journey dashboard pages: the cross-type home, the type dashboards, actions, changes, inspection and templates                                                                                                                              |
| `homepage.spec.js`                     | The homepage's sections, headings and lines, each card's design changes and last updated date                                                                                                                                                        |
| `smoke.spec.js`                        | The homepage and every journey's first page load, and every journey in `content/` loads without problems                                                                                                                                             |
| `journey-engine.spec.js`               | The loader's checks: option values, copy variants, shared pages, Back links from emails, layouts                                                                                                                                                     |
| `copy-variants.spec.js`                | `?copy=` and `?_copy=`, the screen wall's variant cards, the compare page and the JPG export                                                                                                                                                         |
| `tools-handoff.spec.js`                | `handoff:` dates on the tools page and homepage card, the handoff history, marking pages from the wall                                                                                                                                               |
| `handoffs-frozen.spec.js`              | Frozen copies at `/handoffs/<journey>/<date>/<page>`                                                                                                                                                                                                 |
| `tools-scenarios.spec.js`              | The Scenarios tab: preview variants, columns and live scenarios                                                                                                                                                                                      |
| `research-participant.spec.js`         | The footer's Participant details box and the hooks that use it                                                                                                                                                                                       |
| `apply-juggling-licence.spec.js`       | The example journey end to end                                                                                                                                                                                                                       |
| `renew-juggling-licence.spec.js`       | The mock One Login and Government Gateway sign in, sign out, and exits to other journeys on the tools page                                                                                                                                           |
| `review-juggling-applications.spec.js` | The `staff` layout                                                                                                                                                                                                                                   |
| `page-types.spec.js`                   | Date pages (both components, bounds, errors), options that reveal fields, the task list's statuses and links, and the add-another list's add, change, remove, limits and change detour                                                               |
| `test-conventions.spec.js`             | The other specs read journey copy from `content/` (see below)                                                                                                                                                                                        |
| `errors.spec.js`                       | A blank submit shows the page error on every journey, and `?errors=false` switches errors off and back on                                                                                                                                            |
| `preview-isolation.spec.js`            | A preview link and its Change links never change the visitor's own answers                                                                                                                                                                           |
| `flow-diagram-offline.spec.js`         | Every journey's flow diagram draws with every off-origin request blocked                                                                                                                                                                             |
| `custom-page-links.spec.js`            | `links:` on a page with its own template draws arrows on the flow diagram                                                                                                                                                                            |
| `screen-wall.spec.js`                  | The screen wall fetches only the screens near the viewport until it scrolls                                                                                                                                                                          |
| `export-screens.spec.js`               | The JPG export works with a very large cookie and names the file after the journey                                                                                                                                                                   |
| `walkthrough-content.spec.js`          | A content journey's standard story reaches the confirmation page with one picture for each page, a non-live sample is one picture, a live sample and a copy variant walk, and an address the prototype does not answer fails the walk as unreachable |
| `walkthrough-heroku.spec.js`           | The latest Heroku version walks from its demo start route to the submitted page and notes that the transporter question was answered by the walk                                                                                                     |

The real frontends' specs run with `npm run test:base` (`tests/base/`, port 3057) and `npm run test:image` (`tests/image/`, port 3058):

| Spec                                 | What it checks                                                                                                                                                                                                                                                                                |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `base/walkthrough-base.spec.js`      | Each overlay's example-notification scenario either walks to its final page or records a `Failed` annotation with a kind, and its real journey smoke records none; an overlay with a new page after `arrival-status` reaches check answers and notes the page as reached                      |
| `base/password-and-loopback.spec.js` | Every path to a real frontend asks for the password first, and each frontend refuses the machine's own address                                                                                                                                                                                |
| `base/pass-through.spec.js`          | The frontend's health, assets, refused answers and saved answers come back through the prototype                                                                                                                                                                                              |
| `base/sign-in.spec.js`               | Stub sign-in lands on each overlay's own dashboard                                                                                                                                                                                                                                            |
| `base/examples.spec.js`              | Adding examples lists them for the participant who added them and for nobody else                                                                                                                                                                                                             |
| `base/screen-wall.spec.js`           | Each overlay's tools page has one card per page of its navigation, a take action and a flow diagram                                                                                                                                                                                           |
| `base/plants-smoke.spec.js`          | The pinned plants frontend's own journey smoke passes through the prototype                                                                                                                                                                                                                   |
| `base/germinal-walk.spec.js`         | The germinal journey runs from sign-in to confirmation with an uploaded document                                                                                                                                                                                                              |
| `base/take-a-page.spec.js`           | A taken page shows the designer's heading in the real header, footer, stylesheets and Back link, is listed as taken, and returns the real page once let go                                                                                                                                    |
| `base/write-through.spec.js`         | A taken page of each kind moves on to the page the real page moves on to, and shows the real error messages in its own error summary                                                                                                                                                          |
| `base/placeholders.spec.js`          | A dropped required field gets its stated placeholder, a dropped gate-read field is listed under needs a person, and Kit-only answers stay out of the real check answers                                                                                                                       |
| `base/added-page.spec.js`            | A new page sits after a real page or another new page, is listed as new, and sends the participant on to the page the real page named                                                                                                                                                         |
| `base/pin-bump.spec.js`              | Changing an overlay's pin while the prototype runs starts the real frontend at the new commit, routes the set to it, and serves the new commit's copy                                                                                                                                         |
| `base/ledger.spec.js`                | Each set's normal GET branches name pages the real journey serves, and the ledger page shows its four categories and says what it cannot see                                                                                                                                                  |
| `base/live-data.spec.js`             | A taken check answers page, dashboard, hub or picker shows the participant's own answers: through the view-model read at a pin that has it, through the answers mirror at one that has not, and with research mode hiding placeholder rows                                                    |
| `image/image.spec.js`                | The built image, built with `WALKTHROUGHS=none`, asks for the password, opens the plants dashboard, shows the no-walkthroughs page at `/walkthroughs`, keeps every frontend off its own address, looks up a postcode, searches commodities and shows the lifted Heroku journey's service name |

`walkthroughs/walkthroughs.walkthrough.spec.js` records the walkthroughs and runs only through `npm run walkthrough`.

The taken-page and new-page base specs write their pages into a copy under `.tmp/base-overlays`, never into `overlays/`. The copy runs plants and live animals at the commits `base/view-model-pins.json` names, which carry the frontends' view-model read; germinal products keeps its committed pin and so exercises the answers mirror. Move that file only after a frontend commit carrying the read is pushed.

Every page `smoke.spec.js` opens is also checked with axe. `npm run test:production` runs `tests/production/` against the published image's settings, on port 3056.

The engine specs exercise the engine through the example journeys `apply-juggling-licence`, `renew-juggling-licence`, `review-juggling-applications`, `trade-imports-example`, `cross-journey-dashboard` and `sign-in-to-dashboard`, and `page-types.spec.js` runs against `content/page-type-examples`. `page-types.spec.js` needs `content/page-type-examples` and fails without it. The other engine specs skip when their journey has gone, so you can delete those examples when you start your own journeys; delete their specs at the same time to tidy up.

`smoke.spec.js` needs no changes for a new journey: it reads the journeys from `app/config/shared/journeys.js`.

### Handoff specs skip until a handoff is committed

The frozen copy specs need a `handoff:` date that is committed, because a frozen copy is the content at the commit that wrote the date. Until then they skip (`no committed handoff to freeze`). The example journey's dates count once they are committed.

## Tests must not hard-code journey copy

Content designers reword pages in `content/` without running the tests, so a test that spells out a heading, an error message or an option label breaks on every reword. Instead, specs read the copy from the content files through `tests/e2e/helpers/journey.js`:

```js
const { copyOf } = require('./helpers/journey')
const { answer, fillAnswer, fillField, submit, expectHeading, expectError } =
  copyOf('apply-juggling-licence')

await answer(page, 'how-many-balls', 'three-or-more') // an option by its value
await fillField(page, 'your-details', 'full-name', 'Jo Bloggs') // a form field by name
await submit(page, 'your-details') // the page's own button text
await expectHeading(page, 'check-your-answers')
await expectError(page, 'how-many-balls') // the page's `required` error
```

Pages are named by id, options by their `value` and form fields by their `name`: the identifiers the journey's logic already depends on. `followLink(page, id, target)` finds a body link by where it goes, `followResearchLink(page, id, target)` opens a footer user research link's page by where it goes, `changeLink(page, id, target)` finds a summary row's Change link by the page it changes, and `expectBodyCopy(page, id, phrase)` keeps a prose assertion literal but fails naming the content file when the phrase is gone.

Literals are fine for design-system chrome (`Continue`, `Back`, `Sign out`, `There is a problem`) and for fixture data (`JL-123456`, `Jo Bloggs`). `tests/e2e/test-conventions.spec.js` scans the specs and fails on the idioms that used to break: a heading or error summary asserted against a literal string, and `getByLabel(/regex/)`. End a statement with `// copy-ok` if it really must keep one.

Branching options carry an explicit `value:` in their page file, and the loader refuses a `journey.yaml` that compares an answer with a value none of the page's options can store (see `content/README.md`), so a reword can't send the journey the wrong way either.

## Debugging failed tests

- `npm run test:fit -- --headed` to watch
- screenshots of failures are saved in `test-results/`
- `npx playwright show-report` opens the HTML report

**Port 3054 in use:** stop the leftover test server, or set `PORT`.

**Tests time out:** check the test server starts with `npm run dev:kit-only`, the Kit alone with no real frontends.
