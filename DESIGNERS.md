# Designer guide

One page for everyone who designs in this prototype. The full reference for the content files is [content/README.md](./content/README.md).

## Two kinds of designer

| You are a            | You change                                                                                                                                                    | You touch                                                                                     |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Content designer     | The words and the flow: headings, hints, options, errors, buttons, dates, reveals, task lists and add-another lists, page order, branching, which pages exist | The markdown pages in `content/<journey>/pages/` and `content/<journey>/journey.yaml`         |
| Interaction designer | Pages the content files cannot say: custom pages and plain Kit pages                                                                                          | Templates in `app/views/<journey>/` and hooks in `app/lib/<journey>/`, built with their agent |

## A journey is a folder

`content/<journey>/journey.yaml` holds the flow and the copy the pages share, and `content/<journey>/pages/<page>.md` holds each page's words. The example in `content/trade-imports-example/` is the smallest one to copy. Run `npm run dev` and open `http://localhost:3000/tools/journeys/<journey>` to see the flow diagram and the screen wall.

## Dates, reveals, task lists and lists

The content files also cover a date page, options that reveal fields, a task list and an add-another list. `content/page-type-examples/` shows each one, and [content/README.md](./content/README.md) has the settings for each.

## Handing a page over

Handing over is optional. Use it when a page is ready for developers to build. Skip it otherwise: nothing else in the prototype depends on it, and a journey with no `handoff:` dates works the same. Today only the two example journeys use it.

When a page is ready for development, mark it from its card on the screen wall (Mark ready for development), or add `handoff: <date>` to its entry in `journey.yaml`. The date is the day the design was handed over.

- The wall shows the page as **Ready for development**. If its copy, its copy variants or its own rules in `journey.yaml` change after the handoff, the tag turns yellow: **Changed since handoff**. Editing the copy and putting it back leaves it ready.
- Handing the same page over again on the same day adds a comment with the time to the line.
- Once the handoff is committed and merged, a tag `handoff/<journey>/<date>` is created for it, and the frozen copy is served at `/handoffs/<journey>/<date>/<page>`. `/handoffs/<journey>/latest/<page>` is the most recent.

## One live version

A journey has one live version: the one in `content/`. To keep an old design, do not copy the folder. The handoff tag and the frozen copy hold it. If you must work on a new version beside the old, give it its own id and set `homepage.family` and `homepage.version`.

## Who owns which words

- The words on a journey's own pages belong to design: `content/<journey>/pages/*.md` and the copy in its `journey.yaml`. Engineering does not change them, and reports a problem in them to the designer instead.
- The copy in a `journey.yaml` is its top-level `name` (the service name in the header when there is no `serviceName`), its top-level `text:` block, and every `text`, `label`, `title`, `hint`, `heading`, `description`, `serviceName` and `organisation` line outside its `homepage:` block, such as a link's text, the service name and a screen state's label. Its sample answers (`preview` `data:`) and its flow are not copy.
- CLAUDE.md tells an agent not to change this copy unless you asked for that change, as for a page's words. No hook checks a `journey.yaml` yet.
- The pages that list the prototypes belong to engineering, who may change them: the homepage at `/`, the All versions of the import notification prototype page at `/heroku-pages/index` (`content/heroku-pages/`, its view and hooks), and their card and section data: each journey's `homepage:` block, the sections in `app/config/shared/journeys.js` and `content/heroku-pages/versions.yaml`.

## Heroku's versions

Each version of Heroku's prototype is its own content journey, taken from Heroku at commit `da530d6`, and the homepage groups them as one family. The All versions of the import notification prototype page at `/heroku-pages/index` opens each one, and `content/heroku-pages/versions.yaml` lists them, grouped as on the homepage. Make later changes in this design prototype, never in Heroku. [docs/converted-heroku.md](./docs/converted-heroku.md) lists the pieces they share and the data that stays Heroku's.

Each journey's words are in its own folder under `content/`:

- Sign-in to dashboard, at `/sign-in-to-dashboard`, with its words in `content/sign-in-to-dashboard/`.
- Cross-journey dashboard, at `/cross-journey-dashboard`, with its words in `content/cross-journey-dashboard/`.
- The newest version, at `/import-notification` on the converted layout from its dashboard, with its words in `content/import-notification/`: its dashboards, the notification from its type to the submitted page, templates, amend, copy as new, the address book with the postcode lookup, the transporter type pages (`?transporter-design=new`), and the three experiments: the address book without tabs (`?address-book-design=combined`) and with a transporters tab (`?address-book-design=transporters-tab`), and address types added as you use them (`?address-types=inferred`), each switched off with `original`.
- Round 2 (live animals), at `/live-animals-research-round-2` on the converted layout, from its dashboards through the notification to the submitted page, with its notification overview, roles and addresses and check your answers, deleting, amending and copying a notification as new, its templates and its address book, and its words in `content/live-animals-research-round-2/`. Every page of the version runs on the converted layout, and the all versions page opens it at its live animals dashboard.
- Round 1 (germinal products), at `/germinal-products-research-round-1` on the converted layout, from its dashboard through the notification to the submitted page, with its overview, amend, delete and copy as new, its templates and its address book, with its words in `content/germinal-products-research-round-1/`. Every page of the version is on the converted layout, and the all versions page opens it at its germinal products dashboard.
- Heroku's intro and checker pages, at `/heroku-intro`, with their words in `content/heroku-intro/`.
- All versions of the import notification prototype, at `/heroku-pages`, with its words in `content/heroku-pages/`.
- The root version's dashboard, notification overview and notification pages, at `/heroku-first-notification`, with their words in `content/heroku-first-notification/`. They are the origin of the import, what are you importing, reason for import, consignment details, animal identification, additional animal details, arrival details, transit countries, transporter, upload documents, roles and addresses, the address book (list, add, view, change and delete), the address pickers, the CPH number page, the permanent address page, the transporter add pages (type, private and commercial), contact address, review, declaration and the submitted page.
- Design release 1 (as built), at `/first-notification-as-built` on the converted layout, with its words in `content/first-notification-as-built/`: every page of the version, from the origin of the import to the submitted page, with the transporter's add pages, the overview, the dashboard, its own address book pages (list, add, view, change and delete), whose saved addresses are shared with the other converted journeys, and the postcode lookup, in the words the developers built, with no contact address. Each page but the permanent address page, the dashboard, the address book list, view and delete pages and the postcode lookup shows a note listing how it was built differently from the design (a panel on wide screens, a closed details element on narrower ones), written in the page file's `buildDifferences` list (the address details page keeps one list for each way it is opened, under `buildDifferencesOpenedFrom`). No link opens the root version.
- Round 1 (live animals), at `/live-animals-research-round-1` on the converted layout, from the origin of the import to the submitted page, with its overview and its own IPAFFS-style dashboard, with its words in `content/live-animals-research-round-1/`. Its address book opens the root version's journey, and the all versions page opens it at its dashboard.

## Trying things out

- `?preview=1` shows any page with sample answers, without walking the journey. A preview never changes the answers of the person looking.
- The footer's **Turn errors off** link lets a participant click through without filling anything in. It applies to every journey.
- `?copy=<variant>` shows a variation of a page for the session.
- `?_nojs` shows a page as it looks without JavaScript, for that one link.

## Watching every journey

Run `npm run walkthrough` to walk every journey page by page. It builds a demo page of pictures and videos, also served at `/walkthroughs`, locally and on the hosted prototype. Videos are made only when a push to `main` carries `[video]` in its message, or when the workflow is run by hand. Such a push publishes twice, and the published demo page with its videos and pictures is a public release asset. [docs/walkthroughs.md](./docs/walkthroughs.md) says what it walks.

## Real services

The prototype runs no real frontend. A real journey comes in as a snapshot: `tim prototype snapshot <journey> --at <commit>`, or the Take a snapshot page under tools, writes the real service at a commit as an ordinary content journey you change like any other. `snapshots/<journey>/snapshot.json` records where it came from, the real rules the engine cannot say ("real rule not modelled") and the pages the real frontend's own tests never reached ("not seen rendered"); both show on the page cards of the tools page, and so do the real page as the tests rendered it, and the error states the real frontend's tests showed, with a picture of each when the tests recorded one. "Not read from source" marks a field whose name, label or options the real template builds in code, and, when the tests never rendered it, its page is written as a custom page that shows what could be read. A snapshot journey's `journey.yaml` `preview.data` holds the last answer the frontend's own tests gave each question page, stored as the engine stores it. Where the tests showed that a page's answer decided the next page, the page gets one `next:` rule per answer, ahead of the flow order. A snapshot also brings the real frontend's stub data (its address book, countries, ports, transporters, document types and commodities) and its own styles at that commit, so the pickers and lists on its laid-out pages show that data and the pages look as the real ones do. The Heroku pages' data comes from the newest snapshots: the address book, transporters, origin countries and ports of entry from the newest animals snapshot, and commodity species or groups from the newest snapshot of each set. `tim prototype copy <journey> <name>` saves a copy of one under your own name, with its own address and the same source commit, and `tim prototype not-built-yet <journey>` lists, page by page, what your changes add or remove against the real frontend at that commit, with the requirement ids and titles each carries; both write into `snapshots/<journey>/`, never by hand, and `tim prototype real-changes <journey>` writes `snapshots/<journey>/real-changes/`, also never by hand. High-risk plants, live animals and germinal products are on the homepage as snapshots you change like any other journey. Contact addresses, branch addresses and the other rows that [the data table](docs/converted-heroku.md#data-from-the-real-services) marks as Heroku's stay Heroku's data. A converted Heroku journey's shared pieces are listed in [docs/converted-heroku.md](docs/converted-heroku.md#shared-pieces-for-converted-journeys). A page the tests rendered is laid out as the real page drew it: see [the content guide](content/README.md). The hub, the dashboard and check answers show the sample until the participant answers, then their own answers and statuses; a status word is changed in the page file. A page the tests rendered that the real flow does not list, such as the hub or an address picker, is written as a custom page after the flow pages, and shows on the flow diagram and screen wall through its links.

### Moving your journey onto a newer snapshot

`tim prototype real-changes <journey>`, or the Work out the real changes button on the real-changes page of the journey, shows what engineering changed on the real frontend since your journey was taken, page by page with pictures, and how many commits behind it is. The journey's tools page says how many commits behind the frontend's branch it is, or that this has not been worked out yet. It moves nothing, and a move removes the report. Commit the report it writes before you move the journey: a move refuses changes that are not committed, and removes the report.

`tim prototype move <journey> --to <commit>` moves your journey onto a newer commit of the real frontend. Commit your changes to the journey first.

- A page you did not change takes the new one, and a page only you changed stays as you left it.
- Where you and engineering changed different words on one page, engineering's are taken and yours kept.
- Both sides changed the same words: yours are kept, and the move lists each place with your version, engineering's and the exact `tim prototype take-theirs` command to run if you want engineering's instead (keep mine needs nothing run). Taking theirs changes only that place and commits nothing.
- A page, field or option engineering removed that you changed is kept, and the move lists it as gone from the real journey.
- A page you deleted that engineering changed stays deleted, and is listed with no take theirs.
- A page you added is kept, and joins the new flow after the page it followed.
- The move is one commit. Straight after the move, before you make another commit, `git revert -m 1 HEAD` undoes it.
- The move works the Not built yet list out again, in the same commit. Items the real service now has move to Built, and the clashes are listed as Built differently.
- The move keeps a report in `snapshots/<journey>/moves/`, in the same commit. The journey's page under tools links to its move page, which shows the latest move with the old page, the new page and your page side by side, and links to earlier moves. Your page there is as it is now, not as it was at the move.
- Each copy of a journey is moved on its own, and has its own list and its own moves.

## Before you ask for a review

1. `npm test` and `npm run test:fit:ci` pass.
2. A pull request that changes only page files, or only the `text:` keys and blocks and the `handoff:` lines of a `journey.yaml`, runs the quick content check. Removing or renaming a `text:` key, or changing a `value:`, runs the full check. One that changes anything else, a `journey.yaml`'s flow included, runs the full check, and the engine owner is asked to look.
