# Designer guide

One page for everyone who designs in this prototype. The full reference for the content files is [content/README.md](./content/README.md).

## Two kinds of designer

| You are a            | You change                                                                                                  | You touch                                                                                     |
| -------------------- | ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Content designer     | The words and the flow: headings, hints, options, errors, buttons, page order, branching, which pages exist | The markdown pages in `content/<journey>/pages/` and `content/<journey>/journey.yaml`         |
| Interaction designer | Pages the content files cannot say: custom pages and plain Kit pages                                        | Templates in `app/views/<journey>/` and hooks in `app/lib/<journey>/`, built with their agent |

## A journey is a folder

`content/<journey>/journey.yaml` holds the flow, and `content/<journey>/pages/<page>.md` holds each page's words. The example in `content/trade-imports-example/` is the smallest one to copy. Run `npm run dev` and open `http://localhost:3000/tools/journeys/<journey>` to see the flow diagram and the screen wall.

## Handing a page over

When a page is ready for developers, mark it from its card on the screen wall (Mark ready for dev), or add `handoff: <date>` to its entry in `journey.yaml`. The date is the day the design was handed over.

- The wall shows the page as **Ready for dev**. If its copy changes after the handoff, the tag turns yellow: **Changed since handoff**. Editing the copy and putting it back leaves it ready.
- Handing the same page over again on the same day adds a comment with the time to the line.
- Once the handoff is committed and merged, a tag `handoff/<journey>/<date>` is created for it, and the frozen copy is served at `/handoffs/<journey>/<date>/<page>`. `/handoffs/<journey>/latest/<page>` is the most recent.

## One live version

A journey has one live version: the one in `content/`. To keep an old design, do not copy the folder. The handoff tag and the frozen copy hold it. If you must work on a new version beside the old, give it its own id and set `homepage.family` and `homepage.version`.

## Trying things out

- `?preview=1` shows any page with sample answers, without walking the journey. A preview never changes the answers of the person looking.
- The footer's **Turn errors off** link lets a participant click through without filling anything in. It applies to every journey.
- `?copy=<variant>` shows a variation of a page for the session.

## Starting from a real journey

Run `npm run overlay:new -- <set>` (`high-risk-plants`, `live-animals` or `germinal-products`) to pin the journey as it is today. `npm run dev` then runs it behind the prototype with stub data, on the Node version it asks for. Open `/tools/real-journeys/<set>` for every page of the journey as a wall of screens and a flow diagram. Press **Add examples to your dashboard** to put example notifications on your own dashboard, and nobody else's.

## Before you ask for a review

1. `npm test` and `npm run test:fit:ci` pass.
2. A pull request that changes only `content/` runs the quick content check; one that changes anything else runs the full check, and the engine owner is asked to look.
