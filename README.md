# trade-imports-prototype

The design prototype for the trade imports services, built on the CDP prototype template with the content engine. It uses the [GOV.UK Prototype Kit](https://github.com/alphagov/govuk-prototype-kit) and
the [GOV.UK Frontend](https://github.com/alphagov/govuk-frontend).

> Basically the `GOV.UK Prototype Kit` and `GOV.UK Frontend` wrapped up and provided on the Core Delivery Platform

- [Requirements](#requirements)
  - [Node.js](#nodejs)
- [GOV.UK Prototype Kit and GOV.UK Frontend](#govuk-prototype-kit-and-govuk-frontend)
- [Running and testing](#running-and-testing)
- [Content designers and interaction designers](#content-designers-and-interaction-designers)
- [Taking changes from the content engine](#taking-changes-from-the-content-engine)
- [Lifting the Heroku prototype](#lifting-the-heroku-prototype)
- [Credits](#credits)
- [Setting a password](#setting-a-password)
- [Setting multiple passwords](#setting-multiple-passwords)
- [Removing the need for a password](#removing-the-need-for-a-password)
- [Npm scripts](#npm-scripts)
- [Updating dependencies](#updating-dependencies)
- [Environment Variables and Secrets](#environment-variables-and-secrets)
  - [Local development](#local-development)
  - [Environment Variables on CDP](#environment-variables-on-cdp)
  - [Environment Variables in the GOV.UK Prototype Kit](#environment-variables-in-the-govuk-prototype-kit)
  - [Secrets](#secrets)
- [Creating a secret](#creating-a-secret)
- [Docker](#docker)
  - [Development image](#development-image)
  - [Production image](#production-image)
  - [Debug docker](#debug-docker)
- [Licence](#licence)
  - [About the licence](#about-the-licence)

## Requirements

### Node.js

Install [Node.js](http://nodejs.org/) `>= v24` and [npm](https://nodejs.org/) `>= v11`. You will find it easier to use
the Node Version Manager [nvm](https://github.com/creationix/nvm)

Each real frontend in `overlays/` runs on the Node version its own `.nvmrc` names. The first run downloads that version into `.real-frontends/node/` and checks it against nodejs.org's published checksums, so no second Node install is needed. It needs `git` and network access once, and no Docker.

To use the correct version of Node.js for this application, via nvm:

```bash
cd trade-imports-prototype
nvm use
```

## GOV.UK Prototype Kit and GOV.UK Frontend

The [GOV.UK Prototype Kit](https://github.com/alphagov/govuk-prototype-kit) is a tool for building interactive
prototypes that look like pages on GOV.UK, it provides components and styles from the
[GOV.UK Frontend](https://github.com/alphagov/govuk-frontend). Both are provided by the
[Government Digital Service (GDS)](https://www.gov.uk/government/organisations/government-digital-service), this
template provides both tools in a wrapper that runs on the Core Delivery Platform at Defra.

> [!NOTE]
> The `GOV.UK Prototype Kit` is built with [express.js](https://expressjs.com/). The `Node.js`
> applications [cdp-node-frontend-template](https://github.com/DEFRA/cdp-node-frontend-template)
> and [cdp-node-backend-template](https://github.com/DEFRA/cdp-node-backend-template) at Defra are built with
> [Hapi.js](https://hapi.dev/)

- For information on the `GOV.UK Prototype Kit` see https://prototype-kit.service.gov.uk/docs/
- For tutorials on how to use the `GOV.UK Prototype Kit`
  see https://prototype-kit.service.gov.uk/docs/tutorials-and-guides
- For help with the underlying `GOV.UK Frontend` see:
  - https://design-system.service.gov.uk/
  - https://github.com/alphagov/govuk-frontend

> [!WARNING]
> The `trade-imports-prototype` is not a production ready application, it is a tool for prototyping. It is not
> designed to be used in production or to be resilient, secure or performant, nor should it be. It is designed to be
> used for prototyping ideas and testing them with users. It's a great tool for prototyping GOV web applications.

## Running and testing

```bash
npm install
npm run dev     # prepares and starts each pinned real frontend, then the prototype on http://localhost:3000; serves taken and new pages from overlays/<set>/ with no restart; changing an overlay's pin restarts that overlay's real frontend by itself, with no Kit restart
npm test        # Vitest: the engine's unit tests
npm run test:fit:ci   # Playwright: every spec in tests/e2e, on PORT (default 3054)
npm run test:production   # the published image's password challenge, on port 3056
npm run test:base         # the pinned real frontends behind the prototype, on port 3057; serves taken and new pages from a copy in .tmp/base-overlays
npm run test:image        # builds the image and opens a real journey in it, on port 3058
npm run walkthrough       # walks every journey page by page and builds a demo page of pictures, videos and traces, served at /walkthroughs; see docs/walkthroughs.md
npm run walkthroughs:prepare   # fetches the published demo page into .walkthroughs/site, which /walkthroughs serves
npm run data:sync              # reads the real frontends' stub data into app/data/, at main (or a set's branch); --check lists drift, --push opens a pull request. A weekly workflow does the same
npm run overlay:new -- <set>   # pins a real journey at its latest commit, and syncs that set's data when the pin moves; with the prototype running, it restarts the overlay's real frontend at the new pin. A prototype with taken pages moves with `tim prototype pin-bump <set>`, which runs overlay:new and merges the taken pages
npm run dev:kit-only      # the prototype alone, with no real frontends and no Heroku postcode files
```

The first `npm run dev` prepares each pin (fetch, `npm ci`, build), which takes several minutes. It also fetches Heroku's postcode files (122 MB, at the commit `heroku.json` records) with `npm run heroku-data:prepare`, so it needs network access to github.com. The files are not in the repo. If the fetch fails the prototype still starts, and Heroku's postcode lookup shows an error. The first time, install the browser with `npx playwright install chromium`. [tests/README.md](./tests/README.md)
says what each spec covers.

The demo page is at `/walkthroughs`, locally and on the hosted prototype. Videos are made only when a push to `main` carries `[video]` in its message, or when the walkthroughs workflow is run by hand. Such a push publishes twice: its own Publish run, then the one the workflow starts. The published demo page and its videos and pictures are a public release asset.

The Playwright specs run on one worker, because they share the session store and write under `content/`.

## Content designers and interaction designers

Journeys are written as content in [content/](./content/), and the designer guide is [DESIGNERS.md](./DESIGNERS.md).
The content engine that turns `journey.yaml` and the markdown pages into running pages is documented in
[content/README.md](./content/README.md).

## Taking changes from the content engine

The engine in `app/` comes from [DEFRA/content-driven-prototype](https://github.com/DEFRA/content-driven-prototype).
[upstream.json](./upstream.json) records the upstream commit last taken and the paths the sync does not merge: some
never taken, others merged by hand. To take what has changed upstream since:

```bash
npm run sync:upstream -- --dry-run   # what would change
npm run sync:upstream                # three-way merge from the recorded commit
```

The sync merges each file from the recorded commit, this repo's copy and upstream's latest, writes conflict markers
where the two disagree, and lists the paths it left alone. It then records the new commit.

## Lifting the Heroku prototype

The Heroku prototype runs here as one hand-coded journey, opened from its card on the homepage at `/heroku`. `npm run lift:heroku` copies it from its repository, and [docs/heroku-lift.md](./docs/heroku-lift.md) says what differs from Heroku.

```bash
npm run lift:heroku -- --dry-run   # what would change
npm run lift:heroku                # copy Heroku's main, and record its commit in heroku.json
```

## Credits

The content engine, its tools page and its tests come from DEFRA/content-driven-prototype; the handoff history,
`includes`, `:::each` and the other additions come from DEFRA's NRF prototypes. The example journeys are from the
content-driven prototype. The date, reveal, task list and add-another page types, and the `page-type-examples`
journey, are this repository's own. The Heroku journey is lifted from
[defra-design/GB-notification-service](https://github.com/defra-design/GB-notification-service) and keeps its licence
(`LICENCE.txt` there).

## Setting a password

> [!CAUTION]
> Do not commit the `.env` file to GitHub, it is in the `.gitignore` file by default. Sensitive information such as a
> password can be provided to a prototype via the Secrets page of your prototype in the CDP Portal Frontend

Basic authentication is on by default in CDP environments for prototypes. This means you will need to set a password
for your prototype. You can do this via your prototypes secrets tab in the Portal Frontend. For information on how to do
this, follow these steps:

1. Read the **Setting a password** section on https://prototype-kit.service.gov.uk/docs/publishing
1. Go to the CDP Portal Frontend
1. Log in
1. Navigate to your prototype on the services list page
1. Navigate to your prototypes `Secrets` tab
1. Add a secret with a name `PASSWORD` and a `value` of your choosing
1. Re-deploy your prototype for the new secrets to be made available to it

## Setting multiple passwords

The `GOV.UK Prototype Kit` has the ability to set up multiple passwords via secrets. For more information on how to do
this read the **If you want to create additional passwords** section on
https://prototype-kit.service.gov.uk/docs/publishing. To add a secret to an environment your prototype is running in
see [Creating a secret](#creating-a-secret)

## Removing the need for a password

By default, the `GOV.UK Prototype Kit` requires a password has been set on your prototype when it has been deployed to
an environment. If you would like to turn off this requirement you can do so by setting the following environment
variable:

```dotenv
ENV USE_AUTH=false
```

This can be set in `cdp-app-config` for instructions on how to do so
read [Environment Variables on CDP](#environment-variables-on-cdp).

## Npm scripts

All available Npm scripts can be seen in [package.json](./package.json)
To view them in your command line run:

```bash
npm run
```

`lift:heroku` copies the Heroku prototype in, and `heroku-data:prepare` fetches Heroku's postcode files. `data:sync` reads the real frontends' stub data into `app/data/<frontend>/` and records the commits read.

## Updating dependencies

To update dependencies use [npm-check-updates](https://github.com/raineorshine/npm-check-updates):

> The following script is a good start. Check out all the options on
> the [npm-check-updates](https://github.com/raineorshine/npm-check-updates)

```bash
ncu --interactive --format group
```

## Environment Variables and Secrets

Environment variables and Secrets are used to configure your prototype. Where you set them can be seen in the table
below.

| Type                                                      | Environment | Where to set them                                   |
| --------------------------------------------------------- | ----------- | --------------------------------------------------- |
| Sensitive secrets and Non-sensitive environment variables | local       | `.env` file                                         |
| Sensitive secrets                                         | CDP         | CDP Portal Frontend services secrets page           |
| Non-sensitive environment variables                       | CDP         | CDP App Config repository by raising a pull request |

### Local development

> [!CAUTION]
> Do not store passwords in GitHub. Sensitive information such as a password can be provided to a prototype via the
> secrets page in the CDP Portal Frontend. The `.env` file is for local development only.

To set environment variables and secrets locally copy the [.env.template](./.env.template) file to `.env` and add any
environment variables or secrets your local environment needs.

### Environment Variables on CDP

When your prototype is running on a CDP environment, E.g. `dev` or `ext-test`. You can set environment variables via a
GitHub pull request.

To add environment variables read - https://github.com/DEFRA/cdp-documentation/blob/main/how-to/config.md. This will
guide you to add non-sensitive environment variables to the https://github.com/DEFRA/cdp-app-config repository via a
pull request.

### Environment Variables in the GOV.UK Prototype Kit

The following environment variables are available in the `GOV.UK Prototype Kit`. For more information see
their https://prototype-kit.service.gov.uk/docs/ or https://github.com/alphagov/govuk-prototype-kit.

| Name            | Value    | Description                                              |
| --------------- | -------- | -------------------------------------------------------- |
| `PASSWORD`      | `string` | Password for basic authentication                        |
| `PASSWORD_KEYS` | `string` | Comma-separated list of keys for password authentication |

### Secrets

To add sensitive environment variables know as secrets to your prototype. Add them via your prototypes secrets page on
the CDP Portal.

## Creating a secret

1. Go to the CDP Portal Frontend
1. Log in
1. Navigate to your prototype on the services list page
1. Navigate to your prototypes `Secrets` tab
1. Add a secret on your chosen environment with a `name` and `value` of your choosing
1. Re-deploy your prototype for the new secrets to be made available to it

## Docker

For the most part you will not need to be concerned with `docker` when running this prototype. Everything is set up and
your `docker` will automatically be built, published and pushed when you deploy a new version of your prototype via the
UI in the CDP Portal. The build fetches each pinned real frontend from GitHub, and Heroku's postcode files at the commit `heroku.json` records, so it needs network access to github.com.

### Development image

Build:

```bash
docker build --target development --no-cache --tag trade-imports-prototype:development .
```

Run:

```bash
docker run -e PORT=3000 -p 3000:3000 trade-imports-prototype:development
```

The image holds the Kit, every pinned real frontend, the lifted Heroku journey with its lift record (`heroku.json`) and Heroku's postcode files, fetched at build time: it installs git, copies the frontends' Node version from the parent image, and prepares each pin at build time. The frontends listen on the container's loopback only, behind the password.

### Production image

The image holds every pinned real frontend, the overlays, the lifted Heroku journey with its lift record and Heroku's postcode files. The real frontends are reachable only through the prototype's password.

Build:

```bash
docker build --no-cache --tag trade-imports-prototype .
```

Run:

> Update the password field to your password

```bash
docker run -e PASSWORD=beepBoopBeep -e PORT=3000 -p 3000:3000 trade-imports-prototype
```

### Debug docker

To debug issues in docker and to have a look at the built docker container in the same way as when it runs on CDP. You
can run an interactive shell:

Build:

```bash
docker build --no-cache --tag trade-imports-prototype .
```

Run:

```bash
docker run -it --entrypoint /bin/ash trade-imports-prototype
```

## Licence

THIS INFORMATION IS LICENSED UNDER THE CONDITIONS OF THE OPEN GOVERNMENT LICENCE found at:

<http://www.nationalarchives.gov.uk/doc/open-government-licence/version/3>

The following attribution statement MUST be cited in your products and applications when using this information.

> Contains public sector information licensed under the Open Government license v3

### About the licence

The Open Government Licence (OGL) was developed by the Controller of Her Majesty's Stationery Office (HMSO) to enable
information providers in the public sector to license the use and re-use of their information under a common open
licence.

It is designed to encourage use and re-use of information freely and flexibly, with only a few conditions.
