# Heroku lift: fidelity table

The Heroku prototype (`defra-design/GB-notification-service`) runs in this prototype as one hand-coded journey. `npm run lift:heroku` copies it in, and `heroku.json` records the Heroku commit it copies. That commit is the one every converted journey comes from,.

The tables between the `lift:` markers are written by the lift, and the one between the `walkthrough:` markers by `npm run walkthrough`. Do not edit them by hand.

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
| `app/data/generated/postcode-addresses/` | 122 MB of postcode files. The lifted lookup fetches them at the recorded commit (npm run heroku-data:prepare).                                            |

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

Only these destinations hold lifted files, and the lift writes them. Our own Heroku code is in `app/lib/heroku/`, outside `lifted/`. Prettier ignores these destinations, every folder under `app/data/`, which tools write (`tim prototype handoff`, the take of a snapshot, `tim prototype copy`, `tim prototype move` and `tim prototype not-built-yet`), and `snapshots/`.

## Data from the real services

The lifted pages and the pages around the journey show the live animals frontend's stub data. Its address book, transporters, origin countries and ports of entry come from the newest animals snapshot, and each set's commodity groups from the newest snapshot of that set (live animals, germinal products). A lift transform replaces what each covered Heroku data module exports with `app/lib/converted-heroku/real-data.js`'s value, so no lifted file is edited by hand. The record of each snapshot, `snapshots/<journey>/snapshot.json`, names the commit its data was read at.

<!-- lift:data:start -->

| Heroku data                                                                                                        | Comes from    | What it reads, or why                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------------ | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Transporters                                                                                                       | Real services | The live animals frontend transporters                                                                                                                                                                                                                                                                                                                                                                             |
| Consignment addresses (parties)                                                                                    | Real services | The live animals frontend address book, each record's roles as its types                                                                                                                                                                                                                                                                                                                                           |
| Countries                                                                                                          | Real services | The live animals frontend origin countries, labelled as the frontend labels them. Member states stay as Heroku has them, because the address search lists them (address-book-lookup-addresses.js)                                                                                                                                                                                                                  |
| Ports of entry (every airport, seaport and rail port)                                                              | Real services | The live animals frontend ports of entry, each as a name and code                                                                                                                                                                                                                                                                                                                                                  |
| Live animals commodities                                                                                           | Real services | The live animals frontend commodity groups, merged into Heroku's rows: species are the real species, rows and curated fields stay Heroku's                                                                                                                                                                                                                                                                         |
| Germinal products commodities                                                                                      | Real services | The germinal products commodity groups, merged into Heroku's rows the same way                                                                                                                                                                                                                                                                                                                                     |
| Address book                                                                                                       | Real services | The newest snapshot's parties and transporters, with Heroku's contact addresses and branch templates. The padding and mixed-type records are removed                                                                                                                                                                                                                                                               |
| Dashboard example notifications: parties, transporter and port of entry                                            | Real services | The first party for each role, the first approved transporter and the first airport of the newest snapshot                                                                                                                                                                                                                                                                                                         |
| Dashboard example templates: horse and chicken species                                                             | Real services | The species ids as the real commodity stubs spell them, so a template's species still resolve                                                                                                                                                                                                                                                                                                                      |
| Address search                                                                                                     | Real services | The newest snapshot's parties through consignment addresses                                                                                                                                                                                                                                                                                                                                                        |
| Places of origin                                                                                                   | Real services | The newest snapshot's parties through consignment addresses                                                                                                                                                                                                                                                                                                                                                        |
| Postcode lookup                                                                                                    | Heroku        | Neither real frontend has a postcode lookup. The lifted lookup is Heroku's; converted journeys use the prototype's own app/lib/postcode-lookup/ with app/data/postcode-addresses/                                                                                                                                                                                                                                  |
| Contact addresses                                                                                                  | Heroku        | Neither real frontend has contact addresses. Converted journeys read the prototype's own committed copy in app/data/converted-heroku/                                                                                                                                                                                                                                                                              |
| Branch addresses                                                                                                   | Heroku        | The live animals address book holds no branch role. Converted journeys read the prototype's own committed copy in app/data/converted-heroku/                                                                                                                                                                                                                                                                       |
| Address search addresses and placeholder phone prefixes                                                            | Heroku        | The real frontends have no address search. Converted journeys read the snapshot parties and contact addresses alongside Heroku's own extra and generated search addresses, and the placeholder phone prefix of each country, from the prototype's own committed copy in app/data/converted-heroku/address-search-addresses.json                                                                                    |
| Transporter contact details in the transporter redesign                                                            | Heroku        | Keyed by Heroku's transporter ids. A private transporter in the newest snapshot shows the phone and email its record carries                                                                                                                                                                                                                                                                                       |
| Exit border control posts                                                                                          | Heroku        | The real frontends do not stub them. Converted journeys read the prototype's own committed copy in app/data/converted-heroku/exit-border-control-posts.json                                                                                                                                                                                                                                                        |
| Country region prefixes                                                                                            | Heroku        | The real frontends hold no region-of-origin prefixes. Converted journeys read the prototype's own committed copy in app/data/converted-heroku/country-region-prefixes.json, copied from Heroku's data                                                                                                                                                                                                              |
| Great Britain and Northern Ireland transporters and transporter types                                              | Heroku        | The real frontends have one list, with no split by nation                                                                                                                                                                                                                                                                                                                                                          |
| Package types, means of transport, import reasons, certification purposes and internal market purposes             | Heroku        | The real frontends keep them in their own copy, not in a stub                                                                                                                                                                                                                                                                                                                                                      |
| The earlier research rounds                                                                                        | Heroku        | A research round shows what it was tested with                                                                                                                                                                                                                                                                                                                                                                     |
| Dashboard example notifications and templates                                                                      | Heroku        | Status, reference and dates are not in the real example notifications, and a snapshot does not claim stored notifications. A template's port of entry may not be one the port of entry page offers, so using that template asks for the port again                                                                                                                                                                 |
| Commodity identifiers and curated fields                                                                           | Heroku        | The real commodity stubs hold a code and species only. Converted journeys read the prototype's own committed copies in app/data/converted-heroku/live-commodity-rows.json, commodities-asking-for-packages.json, commodities-asking-about-unweaned-animals.json, identifier-fields-by-commodity-code.json and identifier-fields-by-commodity.json, the lifted merge of Heroku's curated rows with the real species |
| Commodities with no real group, or a group shared by several commodities (cat, dog, ferret and other live mammals) | Heroku        | A real group cannot say which of its species belongs to which commodity, so Heroku keeps the species                                                                                                                                                                                                                                                                                                               |
| Document type options inside lifted views                                                                          | Heroku        | The converted upload documents page lists them in its page file, and the lifted views still hold them inline                                                                                                                                                                                                                                                                                                       |
| Consignment address sections by commodity code, and the commodities that ask for a permanent address               | Heroku        | The real frontends hold no such list, so the converted addresses page keeps Heroku's two committed files                                                                                                                                                                                                                                                                                                           |

<!-- lift:data:end -->

## Shared pieces for converted journeys

A converted Heroku journey needs nothing from the lift, so it outlives it. It sets `layout: converted-heroku` in its `journey.yaml`, and `app/lib/converted-heroku-convention/` fails a unit test when its hooks, views, the shared code or the shared includes (or any test beside them) require the lift, name a lifted template or asset, or read snapshot data other than through the reader.

| Piece                             | Where it lives                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Layout                            | The `converted-heroku` value of the engine's layouts: the crown header, then the journey's service name with a service navigation of its `header.menu.links` (`app/views/includes/converted-heroku-header.html`), and the Prototype banner                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Styles                            | `app/assets/sass/converted-heroku.scss`, which imports its partials in `app/assets/sass/converted-heroku/` and is compiled to `/public/stylesheets/converted-heroku.css` and linked by `layouts/main.html` for a page on this layout. It holds the rules of `heroku.scss` that the layout and the shared includes use, and imports partials, each holding the rules of `heroku.scss` that particular converted pages use, such as `_prototype-versions.scss` for Heroku's index, `_step-by-step-navigation.scss` for the intro journey's step-by-step page and `_first-notification.scss` for the first notification journey's pages                                                                                                                                                                                                                                                                                                                                           |
| Shared includes                   | `app/views/includes/converted-heroku/`: Heroku's partials that no version owns, with every word and every version branch given by the caller. A version's own partials are folded into its journey's views by its conversion                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| The reader                        | `app/lib/converted-heroku/real-data.js`, the one way converted journeys read the newest animals or plants snapshot. The lifted data modules reach it through the lift transform in `scripts/lift-heroku/data-transforms.js`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Heroku-only data                  | `app/data/converted-heroku/` (contact addresses, branch addresses, address search addresses with their placeholder phone prefixes, dashboard notifications, templates and example notifications) read through `app/lib/converted-heroku/heroku-only-data.js`, and `app/assets/converted-heroku/` (common names). The first notification journey adds the country region prefixes, the live commodity rows, the commodities that ask for a number of packages, the identifier fields of each commodity code and commodity, the commodities that ask about unweaned animals, the exit border control posts, the consignment address sections of each commodity code and the commodities that ask for a permanent address, which `scripts/lift-heroku/data-map.js` says are Heroku's and why                                                                                                                                                                                      |
| The postcode lookup and its files | `app/lib/postcode-lookup/` over `app/data/postcode-addresses/`, Heroku's committed output at the commit `heroku.json` records, byte for byte, with no fetch. The lifted lookup keeps its own fetch until the lift is deleted                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Client scripts                    | Flat in `app/assets/javascripts/`. They hold no words of their own: they read them from the template's data attributes or JSON, and a template loads them from its `pageScripts` block, never from `/javascripts/heroku/`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Pages outside a version           | The `heroku-pages` journey (Heroku's index of versions and the postcode lookup page) and the `heroku-intro` journey (the intro and checker pages)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| The root version                  | `/heroku-first-notification/start` and every page from the origin of the import to the notification submitted page are the `heroku-first-notification` content journey. The dashboard (the journey's home page, at `/heroku-first-notification/dashboard`), the notification overview (`/heroku-first-notification/notification-hub`), the upload documents, roles and addresses, contact address, review, declaration and submitted pages, the address book (list, add, view, change and delete: `address-book`, `address-book-add`, `address-book-lookup`, `address-book-view`, `delete-address`), the address pickers (`consignment-address-select`), the CPH number page, the permanent address page (`permanent-address-animals`) and the transporter add pages (`transporter-add`, `transporter-add-private`, `transporter-add-commercial`) are custom pages. The only lifted page they still link to is the read-only review a submitted notification's View link opens |

The origin and reason pages load `radios-without-aria-expanded.js`, which removes the `aria-expanded` GOV.UK Frontend's radios script sets on radios with a conditional reveal. Axe reports it as `aria-allowed-attr`, and it does so for radios the `govukRadios` macro renders with `conditional`, so no source fix clears it.

The checks that compare a converted piece with the lifted code it was taken from sit in `app/lib/heroku/` and go with the lift.

The preview session's `arrivalDateAtPort` in `content/heroku-first-notification/journey.yaml` must stay inside the arrival date picker's window (7 days back to 6 months ahead), so it must be moved forward before 24 June 2027, and the unit test pins its clock.

## Clashes between Heroku and the prototype

A content journey that converts a Heroku version wins a clash on the paths it answers under that version's base: its pages, the Heroku paths in its table and the routes its hooks register. Heroku answers every other path under the same base. The prototype's homepage, tools, research and vendor routes win a clash with Heroku's.

<!-- lift:clashes:start -->

| Path                                                      | Also answered by                          | Who wins            |
| --------------------------------------------------------- | ----------------------------------------- | ------------------- |
| `/`                                                       | a prototype page                          | the prototype       |
| `/high-risk-plants`                                       | the content journey at /high-risk-plants  | Heroku              |
| `/live-animals`                                           | the content journey at /live-animals      | Heroku              |
| `/germinal-products`                                      | the content journey at /germinal-products | Heroku              |
| `/entry/{*splat}`                                         | the content journey at /entry             | Heroku              |
| `/entry/create-notification`                              | the content journey at /entry             | Heroku              |
| `/entry/notification-type`                                | the content journey at /entry             | Heroku              |
| `/entry/origin-of-the-import`                             | the content journey at /entry             | Heroku              |
| `/entry/what-are-you-importing`                           | the content journey at /entry             | Heroku              |
| `/entry/consignment-details`                              | the content journey at /entry             | Heroku              |
| `/entry/consignment-gross-weight`                         | the content journey at /entry             | Heroku              |
| `/entry/additional-animal-details`                        | the content journey at /entry             | Heroku              |
| `/entry/prototype/reason-for-import`                      | the content journey at /entry             | Heroku              |
| `/entry/reason-for-import`                                | the content journey at /entry             | Heroku              |
| `/entry`                                                  | the content journey at /entry             | Heroku              |
| `/entry/hide-next-sign-in-notice`                         | the content journey at /entry             | the content journey |
| `/entry/service-updates-demo`                             | the content journey at /entry             | the content journey |
| `/entry/hide-service-update`                              | the content journey at /entry             | the content journey |
| `/entry/service-updates`                                  | the content journey at /entry             | the content journey |
| `/entry/start`                                            | the content journey at /entry             | the content journey |
| `/entry/sign-in`                                          | the content journey at /entry             | the content journey |
| `/entry/choose-2`                                         | the content journey at /entry             | the content journey |
| `/entry/choose-3`                                         | the content journey at /entry             | the content journey |
| `/entry/choose-4`                                         | the content journey at /entry             | the content journey |
| `/entry/choose-5`                                         | the content journey at /entry             | the content journey |
| `/entry/choose-6`                                         | the content journey at /entry             | the content journey |
| `/entry/choose`                                           | the content journey at /entry             | the content journey |
| `/entry/go/:type`                                         | the content journey at /entry             | the content journey |
| `/entry/marine-fish`                                      | the content journey at /entry             | the content journey |
| `/entry/high-risk-plants`                                 | the content journey at /entry             | the content journey |
| `/entry/live-animals`                                     | the content journey at /entry             | the content journey |
| `/entry/germinal-products`                                | the content journey at /entry             | the content journey |
| `/entry/templates`                                        | the content journey at /entry             | the content journey |
| `/entry/templates/create`                                 | the content journey at /entry             | the content journey |
| `/entry/templates/save`                                   | the content journey at /entry             | the content journey |
| `/entry/templates/discard`                                | the content journey at /entry             | the content journey |
| `/entry/templates/:templateId`                            | the content journey at /entry             | the content journey |
| `/entry/templates/:templateId/change/:section`            | the content journey at /entry             | Heroku              |
| `/entry/templates/:templateId/use`                        | the content journey at /entry             | Heroku              |
| `/entry/templates/:templateId/edit`                       | the content journey at /entry             | Heroku              |
| `/entry/templates/:templateId/delete`                     | the content journey at /entry             | the content journey |
| `/entry/notifications/make-template`                      | the content journey at /entry             | Heroku              |
| `/entry/notifications/make-template/cancel`               | the content journey at /entry             | Heroku              |
| `/entry/notifications/copy-as-new`                        | the content journey at /entry             | Heroku              |
| `/entry/notifications/amend`                              | the content journey at /entry             | Heroku              |
| `/entry/notifications/cancel-amend`                       | the content journey at /entry             | Heroku              |
| `/entry/actions`                                          | the content journey at /entry             | Heroku              |
| `/entry/changes`                                          | the content journey at /entry             | Heroku              |
| `/entry/inspection`                                       | the content journey at /entry             | Heroku              |
| `/entry/index`                                            | the content journey at /entry             | Heroku              |
| `/entry/dashboard`                                        | the content journey at /entry             | Heroku              |
| `/entry/transporter-redesign-start`                       | the content journey at /entry             | Heroku              |
| `/entry/notification-hub`                                 | the content journey at /entry             | Heroku              |
| `/entry/address-book`                                     | the content journey at /entry             | the content journey |
| `/entry/address-book/add`                                 | the content journey at /entry             | Heroku              |
| `/entry/address-book/add/lookup`                          | the content journey at /entry             | Heroku              |
| `/entry/address-book/add/usage`                           | the content journey at /entry             | Heroku              |
| `/entry/address-book/:addressId/edit`                     | the content journey at /entry             | Heroku              |
| `/entry/address-book/:addressId/delete`                   | the content journey at /entry             | Heroku              |
| `/entry/address-book/:addressId`                          | the content journey at /entry             | Heroku              |
| `/entry/review-notification`                              | the content journey at /entry             | Heroku              |
| `/entry/notifications/delete`                             | the content journey at /entry             | Heroku              |
| `/entry/declaration`                                      | the content journey at /entry             | Heroku              |
| `/entry/notification-submitted`                           | the content journey at /entry             | Heroku              |
| `/entry/upload-documents/:documentId/delete`              | the content journey at /entry             | Heroku              |
| `/entry/upload-documents`                                 | the content journey at /entry             | Heroku              |
| `/entry/animal-identification-details`                    | the content journey at /entry             | Heroku              |
| `/entry/arrival-details`                                  | the content journey at /entry             | Heroku              |
| `/entry/transit-countries`                                | the content journey at /entry             | Heroku              |
| `/entry/contact-address-for-consignment`                  | the content journey at /entry             | Heroku              |
| `/entry/roles-and-addresses`                              | the content journey at /entry             | Heroku              |
| `/entry/transport-details`                                | the content journey at /entry             | Heroku              |
| `/entry/transporter`                                      | the content journey at /entry             | Heroku              |
| `/entry/transporter/add`                                  | the content journey at /entry             | Heroku              |
| `/entry/transporter/add/private`                          | the content journey at /entry             | Heroku              |
| `/entry/transporter/add/commercial`                       | the content journey at /entry             | Heroku              |
| `/entry/transporter/:transporterId/edit`                  | the content journey at /entry             | Heroku              |
| `/entry/transporter/:transporterId/delete`                | the content journey at /entry             | Heroku              |
| `/entry/cph-number`                                       | the content journey at /entry             | Heroku              |
| `/entry/permanent-address`                                | the content journey at /entry             | Heroku              |
| `/entry/permanent-address/select`                         | the content journey at /entry             | Heroku              |
| `/entry/permanent-address/enter-address`                  | the content journey at /entry             | Heroku              |
| `/entry/place-of-origin/add-address`                      | the content journey at /entry             | Heroku              |
| `/entry/consignor-or-exporter/add-address`                | the content journey at /entry             | Heroku              |
| `/entry/consignee/add-address`                            | the content journey at /entry             | Heroku              |
| `/entry/importer/add-address`                             | the content journey at /entry             | Heroku              |
| `/entry/place-of-destination/add-address`                 | the content journey at /entry             | Heroku              |
| `/entry/place-of-origin`                                  | the content journey at /entry             | Heroku              |
| `/entry/consignor-or-exporter`                            | the content journey at /entry             | Heroku              |
| `/entry/consignee`                                        | the content journey at /entry             | Heroku              |
| `/entry/importer`                                         | the content journey at /entry             | Heroku              |
| `/entry/place-of-destination`                             | the content journey at /entry             | Heroku              |
| `/entry/postcode-lookup`                                  | the content journey at /entry             | Heroku              |
| `/entry/address-book/add/find-address`                    | the content journey at /entry             | Heroku              |
| `/entry/address-book/add/find-address/select`             | the content journey at /entry             | Heroku              |
| `/entry/consignee/find-address`                           | the content journey at /entry             | Heroku              |
| `/entry/consignee/find-address/select`                    | the content journey at /entry             | Heroku              |
| `/entry/importer/find-address`                            | the content journey at /entry             | Heroku              |
| `/entry/importer/find-address/select`                     | the content journey at /entry             | Heroku              |
| `/entry/place-of-destination/find-address`                | the content journey at /entry             | Heroku              |
| `/entry/place-of-destination/find-address/select`         | the content journey at /entry             | Heroku              |
| `/entry/mark-service-update-read`                         | the content journey at /entry             | the content journey |
| `/entry/mark-service-update-unread`                       | the content journey at /entry             | the content journey |
| `/entry/upload-documents/virus-check/:documentId`         | the content journey at /entry             | Heroku              |
| `/entry/intro/sign-in`                                    | the content journey at /entry             | Heroku              |
| `/cross-journey/{*splat}`                                 | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/create-notification`                      | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/notification-type`                        | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/origin-of-the-import`                     | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/what-are-you-importing`                   | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/consignment-details`                      | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/consignment-gross-weight`                 | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/additional-animal-details`                | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/prototype/reason-for-import`              | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/reason-for-import`                        | the content journey at /cross-journey     | Heroku              |
| `/cross-journey`                                          | the content journey at /cross-journey     | the content journey |
| `/cross-journey/hide-next-sign-in-notice`                 | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/service-updates-demo`                     | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/hide-service-update`                      | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/service-updates`                          | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/start`                                    | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/sign-in`                                  | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/choose-2`                                 | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/choose-3`                                 | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/choose-4`                                 | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/choose-5`                                 | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/choose-6`                                 | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/choose`                                   | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/go/:type`                                 | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/marine-fish`                              | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/high-risk-plants`                         | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/live-animals`                             | the content journey at /cross-journey     | the content journey |
| `/cross-journey/germinal-products`                        | the content journey at /cross-journey     | the content journey |
| `/cross-journey/templates`                                | the content journey at /cross-journey     | the content journey |
| `/cross-journey/templates/create`                         | the content journey at /cross-journey     | the content journey |
| `/cross-journey/templates/save`                           | the content journey at /cross-journey     | the content journey |
| `/cross-journey/templates/discard`                        | the content journey at /cross-journey     | the content journey |
| `/cross-journey/templates/:templateId`                    | the content journey at /cross-journey     | the content journey |
| `/cross-journey/templates/:templateId/change/:section`    | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/templates/:templateId/use`                | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/templates/:templateId/edit`               | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/templates/:templateId/delete`             | the content journey at /cross-journey     | the content journey |
| `/cross-journey/notifications/make-template`              | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/notifications/make-template/cancel`       | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/notifications/copy-as-new`                | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/notifications/amend`                      | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/notifications/cancel-amend`               | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/actions`                                  | the content journey at /cross-journey     | the content journey |
| `/cross-journey/changes`                                  | the content journey at /cross-journey     | the content journey |
| `/cross-journey/inspection`                               | the content journey at /cross-journey     | the content journey |
| `/cross-journey/index`                                    | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/dashboard`                                | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/transporter-redesign-start`               | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/notification-hub`                         | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/address-book`                             | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/address-book/add`                         | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/address-book/add/lookup`                  | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/address-book/add/usage`                   | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/address-book/:addressId/edit`             | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/address-book/:addressId/delete`           | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/address-book/:addressId`                  | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/review-notification`                      | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/notifications/delete`                     | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/declaration`                              | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/notification-submitted`                   | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/upload-documents/:documentId/delete`      | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/upload-documents`                         | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/animal-identification-details`            | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/arrival-details`                          | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/transit-countries`                        | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/contact-address-for-consignment`          | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/roles-and-addresses`                      | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/transport-details`                        | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/transporter`                              | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/transporter/add`                          | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/transporter/add/private`                  | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/transporter/add/commercial`               | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/transporter/:transporterId/edit`          | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/transporter/:transporterId/delete`        | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/cph-number`                               | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/permanent-address`                        | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/permanent-address/select`                 | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/permanent-address/enter-address`          | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/place-of-origin/add-address`              | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/consignor-or-exporter/add-address`        | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/consignee/add-address`                    | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/importer/add-address`                     | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/place-of-destination/add-address`         | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/place-of-origin`                          | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/consignor-or-exporter`                    | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/consignee`                                | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/importer`                                 | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/place-of-destination`                     | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/postcode-lookup`                          | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/address-book/add/find-address`            | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/address-book/add/find-address/select`     | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/consignee/find-address`                   | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/consignee/find-address/select`            | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/importer/find-address`                    | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/importer/find-address/select`             | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/place-of-destination/find-address`        | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/place-of-destination/find-address/select` | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/mark-service-update-read`                 | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/mark-service-update-unread`               | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/upload-documents/virus-check/:documentId` | the content journey at /cross-journey     | Heroku              |
| `/cross-journey/intro/sign-in`                            | the content journey at /cross-journey     | Heroku              |

<!-- lift:clashes:end -->

## Differences from Heroku

Each difference is a named transform in `scripts/lift-heroku/transforms.js`, or is written in here with why.

| Difference                                                                                                                                                                                                                                   | Found by                                        | Outcome                                                                                                                                                                                                                                                                                                                                                           |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Heroku's `/` is its Design release 1 dashboard when you arrive from inside the prototype. Here `/` is the prototype homepage, and `/dashboard` redirects to it.                                                                              | clash computation                               | Written in. The prototype's homepage owns `/`.                                                                                                                                                                                                                                                                                                                    |
| A page Heroku reached through the Kit's auto-routing keeps its Heroku path (`/intro/...`).                                                                                                                                                   | route smoke                                     | Fixed: the adapter renders a view the path names after every Heroku route.                                                                                                                                                                                                                                                                                        |
| Heroku's postcode lookup shows Heroku's own error when the postcode files are missing. They are missing until `npm run heroku-data:prepare` has run, and in the FIT run.                                                                     | route smoke                                     | Written in. `npm run heroku-data:prepare` fetches them.                                                                                                                                                                                                                                                                                                           |
| The four intro dashboards loaded accessible-autocomplete from a CDN.                                                                                                                                                                         | CDN check                                       | Fixed: the transform `vendor-autocomplete` points them at `/vendor/accessible-autocomplete.min.*`, served from the package.                                                                                                                                                                                                                                       |
| Heroku's stylesheet and client script load only on Heroku's pages.                                                                                                                                                                           | clash with the prototype's own `.app-*` names   | Fixed: `heroku.css` and `/public/javascripts/heroku/application.js` are added to Heroku's two layouts that extend the Kit's branded layout.                                                                                                                                                                                                                       |
| `govuk-shade(var(...), 20%)` in `.step-nav__show-all:hover` compiles to a plain CSS call that browsers ignore.                                                                                                                               | Sass compile                                    | Written in. The hover colour on that control is not applied.                                                                                                                                                                                                                                                                                                      |
| The converted root dashboard is at `/heroku-first-notification/dashboard`. Heroku's lifted root dashboard view answers only filtered, at `/live-animals` and `/germinal-products`, which is what the side-by-side check compares it against. | clash computation                               | Written in. Heroku's index opens the root version at `/heroku-first-notification/start`, which starts a draft notification at the origin of the import; the header and the submitted page open the converted dashboard; `/create-notification` still starts the lifted root notification, for the side-by-side check, and `/dashboard` serves the later versions. |
| Heroku renders partials through `res.app.render`, which skips the Heroku views folder.                                                                                                                                                       | route smoke (`/reason-for-import` answered 500) | Fixed: the transform `app-render-partials` names the Heroku folder in those calls.                                                                                                                                                                                                                                                                                |
| Heroku's intro dashboards extend `layouts/v1-baseline.html` and include `includes/page-header.njk`, and Heroku has neither file.                                                                                                             | template reference check                        | Written in. Those lifted pages still fail; their converted pages in `heroku-intro` render on the converted layout and are left out of the side-by-side check, proved by `tests/e2e/heroku-intro-and-index-pages.spec.js`.                                                                                                                                         |
| A converted page whose Heroku view is a shared root view (the address book) renders a copy of that view; the root view stays lifted for the versions that still render it.                                                                   | conversion                                      | Written in. `/entry/address-book` is the content page, `/design-release-2.1/address-book` is Heroku's.                                                                                                                                                                                                                                                            |
| Heroku rendering, under a converted base, a view whose version-owned copy was removed would fall back to another version's view.                                                                                                             | adapter                                         | Fixed: the adapter refuses the render, logs the view and the path, and answers 500, so the Heroku routes check names the missing table entry.                                                                                                                                                                                                                     |
| The words of the converted pages are in `content/<journey>/pages/*.md`.                                                                                                                                                                      | conversion                                      | Written in.                                                                                                                                                                                                                                                                                                                                                       |
| Heroku's stand-in sign-in page ("This step is not part of the prototype") is replaced by a sign-in method question, the shared One Login and Government Gateway pages and the Defra ID registration pages.                                   | conversion                                      | Written in. `/entry/sign-in` opens the sign-in method page.                                                                                                                                                                                                                                                                                                       |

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

The Sign-in to dashboard (`/entry`) and Cross-journey dashboard (`/cross-journey`) journeys convert the pages around the notification journey. Their headings, page titles and the words their hooks pass in are in `content/sign-in-to-dashboard/pages/` and `content/cross-journey-dashboard/pages/`. What stays in Heroku's code, because unconverted pages show it too:

| Converted page                                                                     | Words that stay in Heroku's code                                                                                                                                                        |
| ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The import type pages, the placeholder dashboards and the dashboards for each type | The import type names, which Heroku's routes write on every `/entry` page                                                                                                               |
| The live animals and germinal products dashboards, in both journeys                | Status labels, result counts, sort labels, example notifications, and the search and filter words in the template, still inline in the moved view                                       |
| Templates, address book, actions, changes, inspection and the cross-type home      | The template and address book messages and the contact and branch addresses (its parties and transporters are the newest snapshot's data), and the words still inline in the moved view |

The moved views keep their other inline words until a later pass moves them into the page files. The intro and checker pages (`heroku-intro`), Heroku's index of versions (`heroku-pages`) and the root version's notification pages (`heroku-first-notification`) hold their words in their page files, and the index's version rows in `content/heroku-pages/versions.yaml`.

`content/heroku-pages/versions.yaml` is the one owner of the version addresses on Heroku's index. A version row repoints its link by editing `versions.yaml` alone: the index page's `links:` in `journey.yaml` lists none of its journey's pages, so its version addresses live only in `versions.yaml`.

The dated dashboard variants in `heroku-intro` (`dashboard-two`, `dashboard-two-7-8-26`, `dashboard-two-22-7-26`, `dashboard-two-27-7-26`, `dashboard-two-no-cheda-or-gbnnns` and `dashboard-figma-1`) each keep a full copy of their words, because the engine has no shared page copy: a page's copy comes from its own file, and a copy variant can only reword the page it belongs to. A change to a label shared by the filter, sort and card copy must be made in all six files.

How the two journeys split the behaviour:

- Sign-in to dashboard: the start page, the import type pages, the placeholder dashboards and the service updates are this version's alone and live in its hooks. Its dashboards, templates, address book and transporters run Heroku's own handlers, called through the adapter.
- Cross-journey dashboard: the Heroku version keeps the rules, so every page runs Heroku's own handler for its request.
- Both journeys sign in through the shared mock sign-in, which a converting journey spreads into the hooks it gives the converted version.
- A page whose behaviour is a Heroku handler's is marked `handler: custom` in the journey's `journey.yaml`.
- The Heroku paths a page answers that are not its own page path are in the table the journey's hooks give the converted version.

## Heroku changes to converted pages since the lift

<!-- lift:converted-changes:start -->

| Page | Change in Heroku | Heroku commits |
| ---- | ---------------- | -------------- |

<!-- lift:converted-changes:end -->

## Walkthroughs

`npm run walkthrough` walks the latest Heroku version from its demo start route and cites the walk here. The route is the version's entry in `heroku.json` `demoStartPaths`, set by hand, and the walk's trace set is in the folder named in the table.

<!-- walkthrough:heroku:start -->

| Version            | Start route                  | Outcome | Pages reached | Trace set        |
| ------------------ | ---------------------------- | ------- | ------------- | ---------------- |
| design-release-2.1 | `transporter-redesign-start` | walked  | 12            | `heroku-f6dd01f` |

<!-- walkthrough:heroku:end -->

## Lifting again

Heroku is frozen at the commit `heroku.json` records. The lift is not run again to follow Heroku. It is re-run only from a clone checked out at the recorded commit, to bring back a lifted original that a conversion is checked against.

```bash
npm run lift:heroku -- --heroku <path to a Heroku clone at the commit heroku.json records> --dry-run
npm run lift:heroku -- --heroku <path to a Heroku clone at the commit heroku.json records>
```

`--heroku` reads the given clone. `--latest` names the version designers work in. The lift keeps the `latest` and each version's `demoStartPaths` that `heroku.json` records.

The lift copies every lifted path that is not a converted page. It never writes a page listed under `converted` in `heroku.json`, and removes one it finds on disk. It never moves `commit` in `heroku.json` past the recorded commit. Whoever lifts sets the Heroku card's `lastUpdated` in `app/config/shared/journeys.yaml` to the date of the recorded commit. A transform whose anchor is missing stops the lift and names itself and the file.

## How a conversion is checked

`npm run walkthrough -- --compare` walks each lifted Heroku version and its converted journey with the same answers and compares every page they reach.

`conversion-check.json` at the repo root holds:

- `pairs`, set by hand by the row that converts a journey. A pair has an `id` and `walks`. A walk has a `name`, a `liftedStart` and a `convertedStart` path, the `answers` given on both sides keyed by field name, or by a type-ahead search's name or id, and optionally `postcodes`, `liftedEnd` and `convertedEnd`. Each end is a path that starts with "/": a side stops at that page without pressing its button, for a page that sends nobody on. A walk with postcodes is walked once for each postcode, with that postcode as the answer to its `postcodeField` (default `postcode`) on both sides.
- `decisions`, written only by the wall.

The lifted version has to be served whole at its own base path, so a conversion takes a base path of its own. Sign-in to dashboard and Cross-journey dashboard share their lifted base paths, so they register no pair until the rows that redo them move each onto a base path of its own and lift again from a clone at the recorded commit.

Pages are paired by the order the two walks reach them. A page passes when the text of `#main-content`, with whitespace collapsed, is identical and its full-page PNG differs by less than 1% of its pixels. Pictures of different sizes are compared on the larger canvas, and the area one lacks counts as differing. A page one side did not reach is missing, which fails.

The run writes its result and the pictures of each failing page to `.walkthroughs/conversion-check/`. The wall at `/tools/conversion-check` is offered where the handoff marks are, which is locally and never on the hosted prototype. It lists each failing page with the lifted, converted and difference pictures and both texts, and a person accepts or sends it back. A kept decision applies to a later failure of the same page while both texts are unchanged and the difference has not grown by more than 1%. Otherwise the page is undecided again.

The command exits 0 only when every compared page passed or was accepted. With no pairs it says so and exits 0.
