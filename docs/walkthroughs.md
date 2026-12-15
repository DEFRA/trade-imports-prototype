# Walkthroughs

A walkthrough is a recording of the prototype walked page by page: a picture of each page, a video and a Playwright trace. `npm run walkthrough` makes them and a demo page that shows them.

## What is walked

| Source                    | Stories                                                                                                                |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Every content journey     | The standard walk, then each scenario `journeyScenarios` lists: live samples, non-live samples, copy variants          |
| The latest Heroku version | One walk from its demo start route in `heroku.json` `demoStartPaths`, through every incomplete task, to the submission |
| Each overlay on the base  | One walk for each example-notification scenario of its set, then the real journey smoke when the registry names one    |

`journeyScenarios` is the one owner of a journey's scenarios and their addresses. A sample that is not live is a one-page preview, so it gets one picture and no video.

## Outcomes

| Outcome | Meaning                                                                                   |
| ------- | ----------------------------------------------------------------------------------------- |
| Walked  | The story reached its last page                                                           |
| Capped  | The story reached 60 pages. Every page it reached took its answers                        |
| Failed  | A page refused its answers, a page could not be reached, or the example could not be read |

The command exits 1 only when the run itself crashes. A failed story is a finding to read in the demo page, not a failed run.

## Answers

A walk answers each form from the journey's own example answers: `previewData` for a content journey, and the example notification for an overlay. A question with no example answer takes a default and the demo page says so under "Answered by default": the first radio option, an example text, a date of 1 January 2026, or an example file.

## Where the output goes

| Path                                       | What                                            |
| ------------------------------------------ | ----------------------------------------------- |
| `.walkthroughs/report.json`                | The Playwright report the verdict is read from  |
| `.walkthroughs/traces/<journey>-<commit>/` | One trace zip for each story, for `tim` to read |
| `.walkthroughs/site/`                      | The demo page, with its pictures and videos     |

None of it is committed. `/walkthroughs` serves `.walkthroughs/site/`, and says there are none when the folder holds no `index.html`.

## In CI

`.github/workflows/walkthroughs.yml` makes videos only when a commit message to `main` holds `[video]`, or when it is run by hand. It publishes the demo page as the `walkthroughs-site.tgz` asset of the `walkthroughs` release, then starts the Publish workflow. The Dockerfile fetches that asset with `npm run walkthroughs:prepare`. Build with `--build-arg WALKTHROUGHS=none` to leave the site out.

The workflow holds `contents: write` to publish the release asset and `actions: write` to start Publish. Publish has no walkthrough step of its own.

A push to `main` carrying `[video]` publishes twice: the push's own Publish run, then the one the walkthroughs workflow starts once the demo page is on the release.

## Why the pace values are what they are

| Value                                     | Why                                                                                |
| ----------------------------------------- | ---------------------------------------------------------------------------------- |
| 1500 ms plus 60 ms a word to read a page  | The base is time to take in the heading, and 60 ms a word is a quick reader's pace |
| Bounds of 2 to 6 seconds a page           | A short page still gets a pause, and a long one never holds the video              |
| 4 to 8 seconds on the last page           | The last page is the one a viewer checks the outcome on                            |
| 2.5 seconds at most to type one answer    | A long answer types at a readable speed and never stalls the walk                  |
| 400 to 500 ms around a choice and a press | The cursor and the highlight ring are seen to arrive before the page changes       |

The fast pace sets every one of them to nothing, for checking that stories still reach their end.

## Why the walk sets `bypassCSP`

The cursor and highlight ring are added to the page by an init script. The real frontends send a content security policy that blocks their styles, so the walk turns the policy off in the browser, for the walk only, and the overlay loads on every real frontend's pages. The server's policy is untouched.

## Why the published demo page is safe to publish

The demo page, its videos and its pictures are a public release asset.

- A run walks `localhost` only. Never point a run at the hosted prototype
- It signs in with the committed test password and nothing else
- The page holds no secrets
- It carries no trace sets: those stay in `.walkthroughs/traces/` and are never published

## Walking a handoff

`npm run walkthrough -- --handoff handoff/<journey>/<date> --set <set>` walks one story, "As handed over", on the journey's frozen copy under `/handoffs/<journey>/<date>/`. It writes its trace set to `.walkthroughs/traces/<journey>-handoff-<date>/`, with an `index.json` listing each trace, the pages it reached and its status, a `handoff.json`, and the set's ledger and prototype-only list. Every trace set a run writes has the same `index.json`. [handoff.md](./handoff.md) says what reads it.

## Options

Run `npm run walkthrough -- --help`. The pace is `WALKTHROUGH_PACE=fast` or `--fast`: it skips the human pauses and is for checking that stories still reach their end.
