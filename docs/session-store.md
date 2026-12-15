# Session store

The Prototype Kit keeps each session in `.tmp/sessions/<id>.json` and runs its session middleware for every request, static files included.

The kit writes the file in place. A request that reads it mid-write (the map pages' dozens of ES modules, still loading while the user presses Continue) finds half a file, which the kit takes for a broken session and deletes. The user is signed out, or their answers vanish.

Saving also reads every other session file and deletes the ones it cannot parse, which catches sessions mid-write the same way.

A proxied request changes only the current overlay, the held target under `overlayAnswers` after a POST on a page a new page follows (it stays held through a chain of new pages until the last one sends the participant on), and the answers mirror: a POST the real service accepted (answered with a redirect) copies its answers by field name into `overlayAnswers[overlayId][journeyId].mirror`. The pass-through reloads the stored session before it proxies, so the Kit's automatic storing of request data cannot write into `session.data`.

## What `AtomicFileStore` changes

- It writes a session to a temporary file and renames it over the old one, so a reader only ever sees a whole file. A failed write removes its temporary file.
- Saving deletes only expired sessions. A file that does not parse is left and logged.
- Saving also removes temporary files older than a minute, which a crashed write leaves behind.
- Everything else is the kit's own store.

## Why it replaces `set` on the kit's class

The kit builds its store inside its own session setup and takes no store class, so `useAtomicFileStore()` puts `AtomicFileStore`'s `set` on the kit's `FileStore`. `app/routes.js` calls it before the first request.

## Taken pages

Answers a taken page keeps only in the prototype, and the real page a new page holds back, are stored in the session under `overlayAnswers[overlayId][journeyId]` as `{ answers, mirror, heldTarget }`. `mirror` holds the answers the real service accepted, by field name; a taken live-data page shows it at a pin whose frontend gives no view model.
