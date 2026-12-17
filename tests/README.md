# End-to-end tests

A snapshot journey is an ordinary content journey, so it is tested like one. Its record reader is tested in `app/lib/journey-engine/snapshot-record.test.js`, the tools page and the picture route in `app/routes/snapshot-tools.test.js`, and the page card's snapshot marks in `app/views/tools/includes/snapshot-marks.test.js`. The take itself, and the files it writes, are tested in the workspace's tim, in `tim/src/commands/prototype/snapshot.test.js` and `tim/src/prototype-page/snapshot/`. The snapshot view hook is tested in `app/lib/snapshot-journeys/snapshot-view-hook.test.js`.

Playwright tests for the prototype: the app starts, every journey's first page loads, and the journey engine, the tools page, the design handoff and the research aids work.

## The image

`npm run test:image` builds the Docker image and runs it (port 3058). It needs network access, because the build fetches Heroku's postcode files for the lifted lookup. The table under [What the specs cover](#what-the-specs-cover) says what the spec checks.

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

| Spec                                   | What it checks                                                                                                                                                                                                                                                                           |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `heroku-routes.spec.js`                | Every GET route Heroku registers, in every mounted version, answers without a server error, every POST route under a converted version's base answers an empty form without one, and the Heroku index loads its stylesheet and script                                                    |
| `postcode-lookup.spec.js`              | The converted postcode lookup page: its layout and stylesheets, the addresses its committed file holds for a postcode, no addresses, and the missing and invalid errors                                                                                                                  |
| `real-data.spec.js`                    | The Heroku pages list the newest snapshot's data: the address book, transporters, origin countries and a commodity group's species                                                                                                                                                       |
| `sign-in-to-dashboard.spec.js`         | The Sign-in to dashboard pages: start, sign in (One Login, Government Gateway, Defra ID registration), the six import type layouts, dashboards, service updates, sign out                                                                                                                |
| `cross-journey-dashboard.spec.js`      | The Cross-journey dashboard pages: the cross-type home, the type dashboards, actions, changes, inspection and templates                                                                                                                                                                  |
| `snapshot-pages.spec.js`               | Each snapshot journey's standard walk answers from its preview data and reaches its last page, and each of its pages opens at its preview address with a heading                                                                                                                         |
| `homepage.spec.js`                     | The homepage's sections, headings and lines, each card's design changes and last updated date                                                                                                                                                                                            |
| `smoke.spec.js`                        | The homepage and every journey's first page load, and every journey in `content/` loads without problems                                                                                                                                                                                 |
| `journey-engine.spec.js`               | The loader's checks: option values, copy variants, shared pages, Back links from emails, layouts                                                                                                                                                                                         |
| `copy-variants.spec.js`                | `?copy=` and `?_copy=`, the screen wall's variant cards, the compare page and the JPG export                                                                                                                                                                                             |
| `tools-handoff.spec.js`                | `handoff:` dates on the tools page and homepage card, the handoff history, marking pages from the wall                                                                                                                                                                                   |
| `handoffs-frozen.spec.js`              | Frozen copies at `/handoffs/<journey>/<date>/<page>`                                                                                                                                                                                                                                     |
| `tools-scenarios.spec.js`              | The Scenarios tab: preview variants, columns and live scenarios                                                                                                                                                                                                                          |
| `research-participant.spec.js`         | The footer's Participant details box and the hooks that use it                                                                                                                                                                                                                           |
| `apply-juggling-licence.spec.js`       | The example journey end to end                                                                                                                                                                                                                                                           |
| `renew-juggling-licence.spec.js`       | The mock One Login and Government Gateway sign in, sign out, and exits to other journeys on the tools page                                                                                                                                                                               |
| `review-juggling-applications.spec.js` | The `staff` layout                                                                                                                                                                                                                                                                       |
| `page-types.spec.js`                   | Date pages (both components, bounds, errors), options that reveal fields, the task list's statuses and links, and the add-another list's add, change, remove, limits and change detour                                                                                                   |
| `test-conventions.spec.js`             | The other specs read journey copy from `content/` (see below)                                                                                                                                                                                                                            |
| `errors.spec.js`                       | A blank submit shows the page error on every journey, and `?errors=false` switches errors off and back on                                                                                                                                                                                |
| `preview-isolation.spec.js`            | A preview link and its Change links never change the visitor's own answers                                                                                                                                                                                                               |
| `flow-diagram-offline.spec.js`         | Every journey's flow diagram draws with every off-origin request blocked                                                                                                                                                                                                                 |
| `custom-page-links.spec.js`            | `links:` on a page with its own template draws arrows on the flow diagram                                                                                                                                                                                                                |
| `screen-wall.spec.js`                  | The screen wall fetches only the screens near the viewport until it scrolls                                                                                                                                                                                                              |
| `export-screens.spec.js`               | The JPG export works with a very large cookie and names the file after the journey                                                                                                                                                                                                       |
| `walkthrough-content.spec.js`          | A content journey's standard story reaches the confirmation page with one picture for each page, a non-live sample is one picture, a live sample and a copy variant walk, and an address the prototype does not answer fails the walk as unreachable                                     |
| `conversion-check.spec.js`             | Both sides of a comparison are walked with the same answers and postcodes, each page is attached as a PNG picture and its main text before it is answered, and the pass rule fails changed text, a changed picture and a missing page and passes a small difference and a hidden overlay |
| `walkthrough-heroku.spec.js`           | The latest Heroku version walks from its demo start route to the submitted page and notes that the transporter question was answered by the walk                                                                                                                                         |

The image spec runs with `npm run test:image` (`tests/image/`, port 3058):

| Spec                  | What it checks                                                                                                                                                                                                                                                                                |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `image/image.spec.js` | The built image, built with `WALKTHROUGHS=none`, asks for the password, opens a content journey, shows the no-walkthroughs page at `/walkthroughs`, looks up a postcode on the lifted page and on the converted page, searches commodities and shows the lifted Heroku journey's service name |

The comparison's pass rule is tested in `scripts/walkthrough/compare-pages.test.js`, its decisions in `app/lib/heroku/conversion-check.test.js`, its run result and exit status in `scripts/walkthrough/comparison-run.test.js`, and the wall in `app/routes/conversion-check.test.js`.

`walkthroughs/walkthroughs.walkthrough.spec.js` records the walkthroughs and runs only through `npm run walkthrough`.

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

**Tests time out:** check the test server starts with `npm run dev`.
