# Heroku lift: fidelity table

The Heroku prototype (`defra-design/GB-notification-service`) runs in this prototype as one hand-coded journey. `npm run lift:heroku` copies it, and `heroku.json` records the Heroku commit it copied.

The tables between the `lift:` markers are written by the lift. Do not edit them by hand.

## Versions

Heroku's index answers at `/heroku`, and at `/index` as Heroku's own service navigation links to it. Each version has its own base path, views, dashboard and saved data.

<!-- lift:versions:start -->

| Heroku index                | Base path                 | View folder                                | Latest |
| --------------------------- | ------------------------- | ------------------------------------------ | ------ |
| Cross-journey dashboard     | `/cross-journey`          | `app/views/heroku/cross-journey/`          |        |
| Design release 1 (as built) | `/design-release-1-built` | `app/views/heroku/design-release-1-built/` |        |
| Design release 2            | `/design-release-2.1`     | `app/views/heroku/design-release-2.1/`     | latest |
| Sign-in to dashboard        | `/entry`                  | `app/views/heroku/entry/`                  |        |
| Round 1 (Live animals)      | `/testing`                | `app/views/heroku/testing/`                |        |
| Round 2 (Live animals)      | `/testing3`               | `app/views/heroku/testing3/`               |        |
| Round 1 (Germinals)         | `/testing4`               | `app/views/heroku/testing4/`               |        |

<!-- lift:versions:end -->

## Not lifted

Every top-level Heroku path the lift skips, and the files inside `app/` it skips, with why.

<!-- lift:not-lifted:start -->

| Heroku path                              | Why                                                                                                                                                       |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.claude/`                               | Heroku's editor launch settings. The prototype has its own .claude/ with its own hooks and settings.                                                      |
| `.github/`                               | Builds Heroku's journey demo. The prototype's own workflows run its checks, and the demo is not lifted.                                                   |
| `.gitattributes`                         | Heroku's repository settings. The prototype's own stand.                                                                                                  |
| `.gitignore`                             | Heroku's repository settings. The prototype's own stand.                                                                                                  |
| `LICENCE.txt`                            | Heroku's licence. The README's Credits names Heroku and its licence, and LICENSES/ holds the prototype's own.                                             |
| `journey-demo/`                          | Heroku's journey videos and demo are not part of the lift.                                                                                                |
| `scripts/`                               | Heroku's data builds. The postcode files come from Heroku's committed output, fetched at the recorded commit.                                             |
| `dash_design_release_2_1.png`            | A stray screenshot that no page uses.                                                                                                                     |
| `dash_testing.png`                       | A stray screenshot that no page uses.                                                                                                                     |
| `dash_testing2.png`                      | A stray screenshot that no page uses.                                                                                                                     |
| `package.json`                           | The prototype's own dependencies. Heroku's runtime packages (@ministryofjustice/frontend, accessible-autocomplete and moment) are added to them directly. |
| `package-lock.json`                      | The prototype's own lockfile, updated in place rather than replaced.                                                                                      |
| `app/views/intro/routes.js`              | Dead code: the Kit never loads a route file from a views folder.                                                                                          |
| `app/filters.js`                         | The Kit's empty default.                                                                                                                                  |
| `app/data/session-data-defaults.js`      | Empty. The prototype has its own session data defaults.                                                                                                   |
| `app/config.json`                        | Its service name and service URL are in heroku.json. The prototype's config holds the prototype's own settings.                                           |
| `app/data/generated/postcode-addresses/` | 122 MB of postcode files. They are fetched at the recorded commit (npm run heroku-data:prepare) and never committed.                                      |

<!-- lift:not-lifted:end -->

## Where a lifted file goes

| Heroku                             | Here                             |
| ---------------------------------- | -------------------------------- |
| `app/routes.js`                    | `app/routes/heroku.js`           |
| `app/lib/*.js`                     | `app/lib/heroku/lifted/`         |
| `app/data/**`                      | `app/lib/heroku/lifted/data/`    |
| `app/utils/**`                     | `app/lib/heroku/lifted/utils/`   |
| `app/views/**`                     | `app/views/heroku/`              |
| `app/assets/javascripts/**`        | `app/assets/javascripts/heroku/` |
| `app/assets/sass/application.scss` | `app/assets/sass/heroku.scss`    |
| `app/assets/images/**`             | `app/assets/images/`             |
| `app/assets/data/**`               | `app/assets/data/`               |

Only these destinations hold lifted files, and the lift writes them. Our own Heroku code is in `app/lib/heroku/`, outside `lifted/`. Prettier ignores exactly these destinations.

## Clashes between Heroku and the prototype

Heroku's routes win a clash with a content journey. The prototype's homepage, tools, research and vendor routes win a clash with Heroku's. A real journey's set base wins while its overlay runs, because the pass-through sits ahead of Heroku in `app/routes.js`.

<!-- lift:clashes:start -->

| Path                 | Also answered by                       | Who wins                                         |
| -------------------- | -------------------------------------- | ------------------------------------------------ |
| `/`                  | a prototype page                       | the prototype                                    |
| `/high-risk-plants`  | the real journey at /high-risk-plants  | the real journey while it runs, otherwise Heroku |
| `/live-animals`      | the real journey at /live-animals      | the real journey while it runs, otherwise Heroku |
| `/germinal-products` | the real journey at /germinal-products | the real journey while it runs, otherwise Heroku |

<!-- lift:clashes:end -->

## Differences from Heroku

Each difference is a named transform in `scripts/lift-heroku/transforms.js`, or is written in here with why.

| Difference                                                                                                                                                      | Found by                                        | Outcome                                                                                                                                     |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Heroku's `/` is its Design release 1 dashboard when you arrive from inside the prototype. Here `/` is the prototype homepage, and `/dashboard` redirects to it. | clash computation                               | Written in. The prototype's homepage owns `/`.                                                                                              |
| Heroku's `/live-animals`, `/germinal-products` and `/high-risk-plants` answer here only when no real journey runs on that set base.                             | clash computation                               | Written in. A running real journey keeps its dashboard.                                                                                     |
| A page Heroku reached through the Kit's auto-routing keeps its Heroku path (`/intro/...`).                                                                      | route smoke                                     | Fixed: the adapter renders a view the path names after every Heroku route.                                                                  |
| Heroku's postcode lookup shows Heroku's own error when the postcode files are missing. They are missing under `npm run dev:kit-only` and in the FIT run.        | route smoke                                     | Written in. `npm run heroku-data:prepare` fetches them.                                                                                     |
| The four intro dashboards loaded accessible-autocomplete from a CDN.                                                                                            | CDN check                                       | Fixed: the transform `vendor-autocomplete` points them at `/vendor/accessible-autocomplete.min.*`, served from the package.                 |
| Heroku's stylesheet and client script load only on Heroku's pages.                                                                                              | clash with the prototype's own `.app-*` names   | Fixed: `heroku.css` and `/public/javascripts/heroku/application.js` are added to Heroku's two layouts that extend the Kit's branded layout. |
| `govuk-shade(var(...), 20%)` in `.step-nav__show-all:hover` compiles to a plain CSS call that browsers ignore.                                                  | Sass compile                                    | Written in. The hover colour on that control is not applied.                                                                                |
| Heroku's Design release 1 (as designed) dashboard has no path of its own.                                                                                       | clash computation                               | Written in. Heroku's index opens it at `/create-notification`, and `/dashboard` serves the later versions.                                  |
| Heroku renders partials through `res.app.render`, which skips the Heroku views folder.                                                                          | route smoke (`/reason-for-import` answered 500) | Fixed: the transform `app-render-partials` names the Heroku folder in those calls.                                                          |
| Heroku's intro dashboards extend `layouts/v1-baseline.html` and include `includes/page-header.njk`, and Heroku has neither file.                                | template reference check                        | Written in. Those intro pages fail on Heroku as they do here.                                                                               |

## govuk-frontend 6.3.0 to 6.6.0

Heroku pins 6.3.0. The prototype runs 6.6.0. Each item of `alphagov/govuk-frontend`'s changelog at `v6.4.0`, `v6.5.0`, `v6.5.1` and `v6.6.0` was checked against the lifted views, Sass and client script.

### 6.4.0

| Changelog item                                                                                             | Outcome        | Evidence                                                                                      |
| ---------------------------------------------------------------------------------------------------------- | -------------- | --------------------------------------------------------------------------------------------- |
| Interruption variant of the Panel component                                                                | Not applicable | No lifted view uses `govukPanel`.                                                             |
| Date input `day`, `month`, `year`, `error` and `values` options, and the error state set by `errorMessage` | Not applicable | The one date input (`partials/cph-number-input.html`) sets its own `items`, which still work. |
| Use `inverse-text` instead of `govuk-colour("white")` on dark functional colours                           | Not applicable | `heroku.scss` has no `govuk-colour("white")`.                                                 |
| Start buttons holding HTML get a `<span>`                                                                  | Not applicable | Every lifted `isStartButton` button holds plain text.                                         |
| Fixes: exit this page overlay, header spacing, file upload with hidden inputs                              | Not applicable | Fixed inside GOV.UK Frontend.                                                                 |

### 6.5.0 and 6.5.1

| Changelog item                                                                               | Outcome        | Evidence                                                         |
| -------------------------------------------------------------------------------------------- | -------------- | ---------------------------------------------------------------- |
| Trial status tag                                                                             | Not applicable | Documentation only.                                              |
| Language navigation and Feedback components                                                  | Not applicable | No lifted view uses either.                                      |
| Service navigation `end` slot aligns inline                                                  | Not applicable | The lifted navigation fills the `navigationEnd` slot, not `end`. |
| Deprecated organisation colours                                                              | Not applicable | `heroku.scss` names no organisation colour.                      |
| Print style updates, and the Service navigation fix with a right-aligned Language navigation | Not applicable | Fixed inside GOV.UK Frontend.                                    |

### 6.6.0

| Changelog item                                         | Outcome        | Evidence                                   |
| ------------------------------------------------------ | -------------- | ------------------------------------------ |
| Character count `countType`, and `maxwords` deprecated | Not applicable | No lifted view uses `govukCharacterCount`. |
| Fixes: `govuk-resolve-colour` guard, the Panel example | Not applicable | Fixed inside GOV.UK Frontend.              |

## Pages that still hold their words inline

Every lifted view holds its words inline in its Nunjucks template until it is converted to a content page or a custom page.

## Heroku changes to converted pages since the lift

<!-- lift:converted-changes:start -->

| Page | Change in Heroku | Heroku commits |
| ---- | ---------------- | -------------- |

<!-- lift:converted-changes:end -->

## Lifting again

```bash
npm run lift:heroku -- --dry-run
npm run lift:heroku
npm run lift:heroku -- --heroku <path to a Heroku clone> --latest <version>
```

`--heroku` lifts from a clone you already have. `--latest` names the version designers work in, and a first lift needs it: a later lift keeps the one `heroku.json` records.

The lift clones Heroku's `main`, copies every lifted path that is not a converted page, removes a lifted file Heroku has deleted, and records the new commit. It never writes a page listed under `converted` in `heroku.json`. It adds a row above for each converted page Heroku changed since the recorded commit. A transform whose anchor is missing stops the lift and names itself and the file.
