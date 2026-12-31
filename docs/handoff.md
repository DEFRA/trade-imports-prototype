# Handing pages to development

A designer marks a page `handoff: <date>` in its `journey.yaml` entry. That page is then **Ready for development**. This page says how the handoff reaches the requirements pipeline and comes back as a comparison on the journey's tools page.

Handoff is optional. Use it when a page is ready for developers to build, and skip it otherwise. Nothing else in the prototype depends on it: a journey with no `handoff:` dates runs, tests and walks the same. Today only the two example journeys (`trade-imports-example` and `apply-juggling-licence`) use it.

## The order

1. Commit the `handoff:` date and push to `main`. `scripts/handoff-tags.js` tags the commit `handoff/<journey>/<date>`.
2. Walk the handoff, in this repo:

   ```bash
   npm run walkthrough -- --handoff handoff/<journey>/<date>
   ```

3. Capture the real app at a commit, from the workspace. tim runs the real frontend's own FIT suite in a copy of that commit:

   ```bash
   tim capture <workarea> --app <app> --commit <sha>
   ```

4. Assemble both into the workarea:

   ```bash
   tim prototype handoff <workarea> --tag handoff/<journey>/<date> --app <app> --commit <sha>
   ```

## What the walk records

The walk opens the journey under `/handoffs/<journey>/<date>/`, the frozen copy of the tag's content, so every URL in the trace is the dated frozen URL. It writes `.walkthroughs/traces/<journey>-handoff-<date>/`:

| File           | What it holds                                                                                                                                      |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `<story>.zip`  | The Playwright trace                                                                                                                               |
| `index.json`   | Each trace: file, spec, test, status and the pages it reached                                                                                      |
| `handoff.json` | The tag, its commit, the journey, the date, and each page handed over that day with its dated frozen URL and whether its content has changed since |

`.walkthroughs/` is never committed. The trace set never leaves the machine that walked it.

## What `tim prototype handoff` does

- Refuses a walk or a capture that is missing, a trace set with no `.zip`, and a `.zip` that is not a Playwright trace tim can read. It names the folder or file and the command that makes it again. Nothing is written when it refuses.
- Copies the walkthrough set to `<workarea>/sources/handoffs/<journey>-<date>/walkthrough/` and writes `page-map.json` beside it.
- Writes `real-pages.json` beside the walkthrough folder: what each real page says and how it differs from the design.
- Adds or replaces three sources in the workarea's `sources.json`: the walkthrough set and the capture (`trace`), and the real-page state (`document`). A new id goes last in `precedence`. The programme owner moves it.
- Writes `app/data/handoff-state/<journey>.json` here. Only `tim prototype handoff` writes that folder. Never edit it by hand.

The workarea can be any programme's, a design release's included. The pages that can be handed over today are those of `content/*/journey.yaml`. The plants prototype's design release pages are not, so nothing is written to that release's `sources.json` yet.

### The page map

A handed-over page of a journey with a record (`snapshots/<journey>/snapshot.json`) pairs with the real page the record names for it, or, for a page you added, the real page of the recorded page it follows. A journey with no record pairs a page with the real page whose id or URL slug equals the page's id or slug in the real app's flow. Any other page is listed with no real page, and the tools page says "no real page".

### The handoff state

For each paired page the state holds the real URL, the maturity `page.js` declares, each date a scenario of the page's spec was signed off, and how the built page differs from the designed one. A difference is the element's role (`what`) with the `built` and `designed` text. It comes from the accessibility snapshot of the page's `main`, taken from the HTML each trace recorded with JavaScript off. A page the capture never reached says so, so a missing page never reads as "built as designed". For a journey with a record, each page's state also holds its Not built yet items (`notBuiltYet`) and the requirement ids and titles it carries (`requirements`); a journey with no record has neither.

## Changed since handoff

A page is changed when, against the commit that wrote its `handoff:` line, any of these differs in content:

- its markdown
- a copy variant file beside it (`<id>~<variant>.md`), added, removed or edited
- its own `journey.yaml` entry, parsed, apart from the `handoff` key

An uncommitted edit counts by its content, so an edit put back is not a change. Layout and comments in `journey.yaml` never count, and nor does another page's entry.

## Why a trace, not a checkout of the tag

The frozen copy of the tag is already served, so the dated frozen URLs are literally what was walked. A checkout of the tag would need a second working copy.
