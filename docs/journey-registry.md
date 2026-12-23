# The journey registry

`app/config/shared/journeys.js` merges the hand-coded journeys in `app/config/shared/journeys.yaml` with the content journeys under `content/` into the list the homepage, `app/routes.js` and the e2e tests read.

- It requires the engine's loader directly, not the engine's index, so tests can import it without loading multer and Playwright.
- A content journey whose definition does not load becomes an Error card in its family, read from the raw `journey.yaml` where it can be, so one broken journey never takes the homepage down.
- A card's `handoff.latestHandoffUrl` opens the journey with every page from its newest handoff, once a handoff stamp is committed, and is null until then.
