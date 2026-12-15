# Designer guide

One page for everyone who designs in this prototype. The full reference for the content files is [content/README.md](./content/README.md).

## Two kinds of designer

| You are a            | You change                                                                                                                                                    | You touch                                                                                     |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Content designer     | The words and the flow: headings, hints, options, errors, buttons, dates, reveals, task lists and add-another lists, page order, branching, which pages exist | The markdown pages in `content/<journey>/pages/` and `content/<journey>/journey.yaml`         |
| Interaction designer | Pages the content files cannot say: custom pages and plain Kit pages                                                                                          | Templates in `app/views/<journey>/` and hooks in `app/lib/<journey>/`, built with their agent |

## A journey is a folder

`content/<journey>/journey.yaml` holds the flow, and `content/<journey>/pages/<page>.md` holds each page's words. The example in `content/trade-imports-example/` is the smallest one to copy. Run `npm run dev` and open `http://localhost:3000/tools/journeys/<journey>` to see the flow diagram and the screen wall.

## Dates, reveals, task lists and lists

The content files also cover a date page, options that reveal fields, a task list and an add-another list. `content/page-type-examples/` shows each one, and [content/README.md](./content/README.md) has the settings for each.

## Handing a page over

When a page is ready for development, mark it from its card on the screen wall (Mark ready for development), or add `handoff: <date>` to its entry in `journey.yaml`. The date is the day the design was handed over.

- The wall shows the page as **Ready for development**. If its copy, its copy variants or its own rules in `journey.yaml` change after the handoff, the tag turns yellow: **Changed since handoff**. Editing the copy and putting it back leaves it ready.
- Handing the same page over again on the same day adds a comment with the time to the line.
- Once the handoff is committed and merged, a tag `handoff/<journey>/<date>` is created for it, and the frozen copy is served at `/handoffs/<journey>/<date>/<page>`. `/handoffs/<journey>/latest/<page>` is the most recent.

## One live version

A journey has one live version: the one in `content/`. To keep an old design, do not copy the folder. The handoff tag and the frozen copy hold it. If you must work on a new version beside the old, give it its own id and set `homepage.family` and `homepage.version`.

## Heroku's versions

Heroku's prototype runs here as one journey, opened from its card on the homepage at `/heroku`. Each of its versions is at the path it has on Heroku. A lifted page is Heroku's code and words until it is converted, so change it in Heroku or convert it. Sign-in to dashboard (`/entry`) and Cross-journey dashboard (`/cross-journey`) are converted: the pages around the notification journey are content journeys whose words are in `content/sign-in-to-dashboard/` and `content/cross-journey-dashboard/`, and the rest of Heroku is lifted. The latest version is the one `heroku.json` names. [docs/heroku-lift.md](./docs/heroku-lift.md) lists what differs from Heroku.

## Trying things out

- `?preview=1` shows any page with sample answers, without walking the journey. A preview never changes the answers of the person looking.
- The footer's **Turn errors off** link lets a participant click through without filling anything in. It applies to every journey.
- `?copy=<variant>` shows a variation of a page for the session.

## Watching every journey

Run `npm run walkthrough` to walk every journey, the latest Heroku version and each real journey page by page. It builds a demo page of pictures and videos, also served at `/walkthroughs`, locally and on the hosted prototype. Videos are made only when a push to `main` carries `[video]` in its message, or when the workflow is run by hand. Such a push publishes twice, and the published demo page with its videos and pictures is a public release asset. [docs/walkthroughs.md](./docs/walkthroughs.md) says what it walks.

## Starting from a real journey

Run `npm run overlay:new -- <set>` (`high-risk-plants`, `live-animals` or `germinal-products`) to pin the journey as it is today. `npm run dev` then runs it behind the prototype with stub data, on the Node version it asks for. Open `/tools/real-journeys/<set>` for every page of the journey as a wall of screens and a flow diagram. The Heroku pages' address book, transporters, origin countries, ports of entry and commodity species are the live animals frontend's stub data. `npm run data:sync` refreshes them, and so do a weekly workflow and a pin move of a set that is read from main. A set synced from its own branch, such as germinal products before it merges, refreshes only its own commodities. Contact addresses, branch addresses, the postcode lookup and the other rows that [the data table](docs/heroku-lift.md#data-from-the-real-services) marks as Heroku's stay Heroku's. Moving the pin restarts that overlay's real frontend, so its stub notifications are lost. Press **Add examples to your dashboard** to put example notifications on your own dashboard, and nobody else's.

## Before you ask for a review

1. `npm test` and `npm run test:fit:ci` pass.
2. A pull request that changes only `content/` runs the quick content check; one that changes anything else runs the full check, and the engine owner is asked to look.

## Taking a real page

Run `tim prototype take <overlay> <page>` with the prototype running to take one real page into `overlays/<set>/`. Edit its words in `overlays/<set>/pages/<page>.md`. A submit writes through to the real frontend. Take also writes `overlays/<set>/requirements.json`, the openspec requirement ids that the ledger's "needs engineering" checks cite.

- `placeholders:` in `journey.yaml` names a value to post for a required field your page dropped.
- A page that drops a field the real journey reads to choose its next page is listed under "Needs a person" on the real journey tools page (`#needs-a-person`) and in the prototype log.
- `after:` puts a page you added after a real page, or after another new page you added earlier in the journey.
- `tim` writes `links: []` on a taken custom page. A new custom page you add lists the pages its template links to under `links:`.
- A taken page keeps the real header, Back link, footer and error messages.
- Every page in the set's `liveDataPages` (`app/config/real-frontends.json`) is taken this way: the dashboard, the hub (a notification's task list), check answers and the address pickers, for example. Each is taken as a custom page, and its template gets `liveData`:
  - `liveData.summaryLists`: the real page's summary lists as `{ title, rows }`, ready for `govukSummaryList({ rows: list.rows })`.
  - `liveData.viewModel`: the real page's whole view context, for a dashboard table, a hub task list or a picker. It is empty at a pin whose frontend gives no view model.
  - `liveData.answers`: the participant's answers by field name. On the dashboard, `liveData.answersByJourney` groups them by journey id.
  - `liveData.answerRows`: summary rows, labelled from your page files, for the answers the real rows cannot show: your pages' extra questions and new pages, and, at a pin with no view model, every answer the participant gave through the prototype.
- Set `"researchMode": true` in `overlays/<set>/overlay.json` for a research round. Check answers then hides every placeholder row listed under "Answered by the prototype" in the ledger.
- Run `tim prototype let-go <overlay> <page>` to give the page back.
- Run `tim prototype pin-bump <overlay>` with the prototype running to move to the newest real commit. It keeps your words, lists what changed since you took each page in `overlays/<set>/pin-bump.md`, and offers to let go of or re-take a page the real page now covers. Moving the pin restarts that overlay's real frontend, so its stub notifications are lost.
- Open `/tools/real-journeys/<set>/ledger` to see what the real service refused, what the prototype answered instead, and what is not built yet or built differently. It cannot see rules the backend, PIMS or IPAFFS would refuse that the stub accepts. The ledger has four lists:
  - **Refused by the real service**: an answer the real frontend would not accept, with its error message, or a page it sent the participant back from.
  - **Not built yet**: a field, option or new page the real service does not have. Each carries a "needs engineering" check and the requirement ids of its real page: for a taken page, that page; for a new page, the real page at the head of its chain of new pages. Take it to engineering with those ids.
  - **Answered by the prototype**: a placeholder the prototype posted for a field your page dropped.
  - **Built differently**: engineering has built it, but not as you designed it. Choose whether to let go of the page or take it again.

Run `tim prototype adopt <overlay> <journey>` to move a content journey you made before the base onto an overlay. The first run writes `overlays/<set>/adopt-<journey>.md` and `.json`, a list of what happens to every page. Run it again with `--confirm <list id>` to write the pages and remove the old journey.

- A page that matches a real page by heading and fields becomes a taken page that keeps your words.
- A page that matches no real page becomes a new page after the page before it.
- A page with no change by you since the port goes back to the real page.
- An ambiguous or refused page is marked "needs a person", and blocks `--confirm` until you resolve it.
- Hooks, other views, page rules and journey-level keys are not carried: the list names them, and they stay where they are.
- Adopt refuses a journey while its research round is open (`researchRound: open` in `journey.yaml`).
- Adopt refuses a shallow checkout. Run `git fetch --unshallow` first.
