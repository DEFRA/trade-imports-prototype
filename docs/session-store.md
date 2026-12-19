# Session store

The Prototype Kit keeps each session in `.tmp/sessions/<id>.json` and runs its session middleware for every request, static files included.

The kit writes the file in place. A request that reads it mid-write (the map pages' dozens of ES modules, still loading while the user presses Continue) finds half a file, which the kit takes for a broken session and deletes. The user is signed out, or their answers vanish.

Saving also reads every other session file and deletes the ones it cannot parse, which catches sessions mid-write the same way.

## What `AtomicFileStore` changes

- It writes a session to a temporary file and renames it over the old one, so a reader only ever sees a whole file. A failed write removes its temporary file.
- Saving deletes only expired sessions. A file that does not parse is left and logged.
- Saving also removes temporary files older than a minute, which a crashed write leaves behind.
- Everything else is the kit's own store.

## Why it replaces `set` on the kit's class

The kit builds its store inside its own session setup and takes no store class, so `useAtomicFileStore()` puts `AtomicFileStore`'s `set` on the kit's `FileStore`. `app/routes.js` calls it before the first request.

## Saving before a redirect or a page

Express-session saves a changed session when the response ends, but it sends the headers, and all of a page but its last byte, before that save finishes. So the browser acts before the session is on disk:

- It follows a redirect on the headers alone, so the next page can read the session from before the change: a loaded notification that is not there, or a submitted one still on its declaration.
- It starts fetching a page's `/plugin-assets/` files while the page is still arriving. The kit runs its data middleware on those requests. On a session's first request, its file is not written yet, so each asset request starts a new session, saves it and sends its cookie, which replaces the browser's. Whatever the page stored, such as `?copy=`, is lost.

The slower the machine, the more often it happens.

`saveSessionBeforeRedirectAndRender` (`app/lib/save-session-before-sending.js`), mounted first in `app/routes.js`, makes every `res.redirect` and `res.render` save the session first, and send nothing until the save is done.
