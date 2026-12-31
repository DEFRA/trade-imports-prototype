# Journey content

This folder holds the words and the logic for the prototype's journeys. The prototype kit builds the screens from these files directly. There is no AI in the loop and no HTML to write.

```
content/
  shared/
    one-login/          the mock GOV.UK One Login (sign in, create an account)
    defra-id/           the mock Defra ID registration (register a Defra account)
    government-gateway/ the mock Government Gateway (sign in, create sign in details)
    pages/              screens shared by more than one journey (create it when you need it)
  apply-juggling-licence/
    journey.yaml        order of pages, branching, what is remembered (logic)
    pages/
      how-many-balls.md one file per screen (content)
      ...
```

**A page's own words (its copy, options, hints, error messages and button text) are in its file in `pages/`.** The copy the pages share is in `journey.yaml`: the service name, the `text:` block and the header's links. Both are the content designer's, under the same copy rule: see [DESIGNERS.md "Who owns which words"](../DESIGNERS.md#who-owns-which-words).

See the flow and every screen side by side at `/tools/journeys/apply-juggling-licence` while `npm run dev` is running. Save a page file or `journey.yaml` and the open browser tab reloads itself with the change; no refresh and no restart needed. The flow diagram keeps the default path (following each page's default `goto` from `start`) on a single row, with branches and exits hanging below it; nothing needs marking as "main" by hand.

The example journeys show everything below in use:

- `apply-juggling-licence`: radios, input, number, email, form, file upload and check answers pages, a branch out, a confirmation and its email, a copy variant, scenarios and handoff dates
- `renew-juggling-licence`: signing in with the mock One Login or Government Gateway, and an exit to another journey
- `review-juggling-applications`: an internal service on the `staff` layout
- `page-type-examples`: a date page (with the GOV.UK date input and with the MoJ date picker), a radios page and a checkboxes page that reveal fields, a task list and an add-another list with its item page
- `trade-imports-example`: the smallest journey, with a hub that has its own template and a plain Kit page
- `cross-journey-dashboard`, `sign-in-to-dashboard`, `import-notification`, `live-animals-research-round-2`, `germinal-products-research-round-1`, `first-notification-as-built` and `live-animals-research-round-1`: converted Heroku journeys on the converted layout

## Editing a page

Every page file has two parts: a short block of settings at the top between `---` lines, then the page copy in markdown.

```markdown
---
type: radios
hint: Count the most you can keep in the air for 10 catches in a row.
options:
  - label: 3 or more
    value: three-or-more
  - label: 1 or 2
    value: one-or-two
  - label: None - I cannot juggle
    value: none
errors:
  required: Select how many balls you can juggle
button: Continue
---

# How many balls can you juggle?
```

The first `# Heading` is the page's question or title. Everything after it is body copy.

### Labels and values

An option has a `label` and, where the journey branches on the answer, a short `value`:

```yaml
options:
  - label: 3 or more
    value: three-or-more
  - label: None - I cannot juggle
    value: none
```

The label is copy: reword it whenever you like. The value is the answer's short name, the one `journey.yaml` uses (`when: { key: ballCount, equals: none }`), so leave it alone when you change the label. Wherever the answer is shown back to the user (`{{ ballCount }}` on a check your answers page, in an email or a certificate) the label appears, not the value. A page whose answer nothing branches on needs no values at all. The app refuses to start a journey whose `journey.yaml` compares an answer with a value none of the page's options has, naming the page and the option, so a mismatch shows up straight away rather than as a wrong turn in the journey.

### Markdown you can use

| Write                           | You get                       |
| ------------------------------- | ----------------------------- |
| `## Heading` / `### Heading`    | medium / small heading        |
| blank line between lines        | new paragraph                 |
| `- item`                        | bulleted list                 |
| `1. item`                       | numbered list                 |
| `[link text](https://...)`      | link                          |
| `[text (opens in new tab)](…)`  | link that opens a new tab     |
| `**bold**`                      | bold                          |
| `\` at the end of a line        | line break inside a paragraph |
| `\| Heading \| Heading \|` rows | table (see below)             |

A table is written the markdown way, one row per line with `|` between the cells and a line of dashes under the headings, and comes out as a GOV.UK table. Two extras match the design system: a body row whose first cell is entirely bold (`| **Standard** | £50 |`) makes that cell the row's header, and a column whose dashes end in a colon (`---:`) is a numeric column, aligned right.

```markdown
| Licence     | Fee (excluding VAT) |
| ----------- | ------------------: |
| **1 year**  |                 £50 |
| **3 years** |                £120 |
```

Do not write HTML or template code in these files. If you need something the list above cannot do, ask a developer to add a block type.

### Blocks

Wrap copy in `:::` lines to get GOV.UK components:

```markdown
:::inset
Your licence lets you juggle in public places in England.
:::

:::details What counts as juggling
Keeping 3 or more objects in the air at once.
:::

:::warning
You must carry your licence when you perform.
:::

:::panel Application complete
Your reference number: {{ applicationReference }}
:::

:::button Start now
:::

:::notification Keeping your information secure
Do not share your sign in details with anyone else.
:::

:::after-button

[Get help with this page](#)

:::
```

`:::notification Title` is the blue notification banner. `:::after-button` moves everything from that line to the end of the file below the page's button: a "Get help with this page" link, or a details block that sits under Continue. When the block holds another block (a details, say), open and close it with four colons (`::::after-button` … `::::`) so the inner `:::` lines do not end it early.

`:::map key` draws a saved boundary (a GeoJSON polygon in the session under `key`) as a small outline, like a location plan. The prototype has no basemap; that would be an add-on.

A link written as `[text](./page-id)` points at a page of whichever journey the file is used in, so a shared page can link to a sibling page (the Government Gateway sign in page links to `./government-gateway-email`). `[text](./$next)` follows the page's own `next` rules in `journey.yaml`, evaluated for the current session, so an email's "Sign in to your account" link never names the page that comes after signing in. A link's address can carry an answer, written without spaces: `[renew your licence](/renew-juggling-licence/start?_ref={{applicationReference}})` takes the reference along, URL-encoded.

`:::if key` shows a block only when an answer exists, and `:::if key equals value` only when it matches:

```markdown
:::if trickPhoto

- a photo of your trick: {{ trickPhoto }}

:::
```

Leave a blank line before a closing `:::` when the block ends with a list, otherwise the formatter folds it into the last item.

### Showing an answer the user gave

Write the answer's name in double curly braces: `{{ applicantEmail }}`. The names are listed under `session:` in `journey.yaml`. An answer to a radios or checkboxes question shows as the option's label (see "Labels and values"); a checkboxes answer shows every label, separated by commas. Useful variations:

- `{{ ballCount | lower }}` lower-case
- `{{ applicantEmail or "user@example.com" }}` fallback when there is no answer yet
- `{{ applicantDetails.fullName }}` a value inside a value
- `{{ yearsJuggling | plural "year" }}` the number with the right word: "1 year", "6 years" (`plural "person" "people"` for a word that does not just add an s)
- `{{ objects | list }}` a checkboxes answer as "A, B and C" instead of a comma-joined list

To repeat a block for each item of a list answer, wrap it in `:::each item in answerName` and `:::`, and use `{{ item.field }}` inside. A list with no items drops the block.

A link to `./$feedback` goes to the page's `feedbackUrl` (or the journey's), the survey the phase banner also links to.

## Settings by page type

| `type`          | Settings you can use                                                                                                                                                                   |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `start`         | `title`                                                                                                                                                                                |
| `content`       | `title`, `actions`                                                                                                                                                                     |
| `radios`        | `hint`, `options` (each with optional `hint`), `errors`, `button`, `bodyFirst` (body copy above the options), `rows` (a summary list above the options, written as on `check-answers`) |
| `checkboxes`    | as radios but for `rows`, plus `actions` of kind `link` or `destructive` beside the button (a Delete link on an agreement page)                                                        |
| `input`         | `hint`, `errors`, `button`, `width`, `label` (see "A label under the heading")                                                                                                         |
| `number`        | as input                                                                                                                                                                               |
| `email`         | as input                                                                                                                                                                               |
| `textarea`      | `hint`, `errors`, `button`, `lines` (box height), `maxLength` (adds a count, `tooLong` error), `optional: true`                                                                        |
| `password`      | `hint`, `errors`, `button`; has a Show/Hide toggle, never stored                                                                                                                       |
| `form`          | `hint`, `fields`, `button`, `actions` (see "Several fields")                                                                                                                           |
| `select`        | `label`, `placeholder`, `options`, `errors`, `button`, `actions`; a dropdown under the heading and body copy                                                                           |
| `date`          | `hint`, `errors`, `button`, `component`, `earliest`, `latest` (see "Dates")                                                                                                            |
| `task-list`     | `tasks` (copy of each row), `statuses`; the rows come from `journey.yaml` (see "Task lists")                                                                                           |
| `add-another`   | `question`, `summary`, `options`, `text`, `errors`, `button` (see "Add-another lists")                                                                                                 |
| `file-upload`   | `hint`, `errors`, `button`                                                                                                                                                             |
| `check-answers` | `rows`, `actions`                                                                                                                                                                      |
| `confirmation`  | `title`, `panel` (with `title` and `body`)                                                                                                                                             |
| `document`      | `title`; a full-width document with no banner or back link                                                                                                                             |
| `custom`        | a developer-built screen; `hint`, `errors` and `text:` (named strings the template renders) still come from here                                                                       |

Every page can also set `layout` to change its chrome:

- `default`: the prototype header and banner
- `one-login`: the GOV.UK One Login look used by the shared sign-in pages
- `government-gateway`: the Government Gateway look: a "Government Gateway" bar, the language toggle, no banner
- `defra-id`: the Defra ID look used by the shared registration pages: a Defra header and the Government Gateway footer, no banner
- `defra-account`: the signed-in Defra account look, with the account navigation and the Government Gateway footer
- `document`: bare crown header, full width, no banner or back link; `type: document` pages get this automatically
- `email`: the same bare header at the usual reading width, with a plain grey band in place of the GOV.UK footer, for the emails the service sends, so they do not look like a page of the service
- `staff`: an internal service for the people who run it: a blue GOV.UK header with the service name and the signed-in user's account, a dropdown holding the menu and account links, the Prototype banner, and a page up to 1440px wide so tables have room; a page's own body class is kept beside the layout's
- `converted-heroku`: a converted Heroku journey: the crown header with the service name and a service navigation of the journey's `header.menu.links`, or the items its hooks set for a request (`headerItems`) when the visitor is signed in, with the `header.account` items at the end of the bar when the visitor is signed in, the Prototype banner, and the converted pages' own stylesheet. A page whose `text:` holds a `buildDifferences` list (each item a `what`, `built` and `designed`) shows a note on how it was built above its back link, with the labels from the journey's `text:` `buildDifferencesNote`; an empty list shows the note's built as designed line. A page hook can pick the list itself and hand it to the page as its model's `buildDifferences`, which wins over the page file's, as the as-built details page picks one of its page file's `buildDifferencesOpenedFrom` lists by how it was opened

`layout:` at the top of `journey.yaml` sets the layout for every page of that journey that does not name its own; the shared sign-in pages keep theirs.

A `caption` ("Apply for a juggling licence", say) shows in grey above the heading of content, radios, form, select and check your answers pages.

### A label under the heading

An `input`, `number` or `email` page normally uses its heading as the label of the box. Add `label:` when the page has copy between the heading and the box, or the box needs its own name:

```markdown
---
type: input
label: Enter the 6 digit code
width: 10
---

# Check your email

We have sent an email to: **{{ signInEmail }}**
```

Add `labelHidden: true` when the copy above the box already says what goes in it: the label is then read by screen readers only.

### Several fields on one page

`type: form` puts more than one text input on a page, an address for example. List the inputs under `fields:`; each has a `name` (kebab-case), a `label` and optionally `hint`, `optional: true`, `width` (a number of characters, or `two-thirds`, `one-half`...), `autocomplete`, `type` (`text` unless you say `tel`, `email`, `textarea` or `password`; a `textarea` with a `maxLength` shows how many characters are left, a `password` gets a Show/Hide button and is never shown again) and its own `errors`. A page whose fields are all passwords sets `remember: false` and names them starting with `_` (see the create password pages) so nothing is kept. The answers are remembered together as one object under the page's `sessionKey` in `journey.yaml`, so `{{ applicantDetails.fullName }}` shows one of them.

```markdown
---
type: form
fields:
  - name: full-name
    label: Full name
    autocomplete: name
    errors:
      required: Enter your full name
  - name: phone
    label: Phone number
    type: tel
    optional: true
button: Continue
---

# Your details
```

The error summary lists one link per field that is missing. A `link` or `destructive` entry under `actions:` on any question page adds a link beside its button (a Cancel link, say).

`title` is only needed when the browser tab title should differ from the heading.

### Dates

`type: date` asks for one date. The page file chooses the component with `component: govukDateInput` (the default: day, month and year boxes) or `component: mojDatePicker` (one box holding `d/m/yyyy`, with a calendar). `earliest` and `latest` are optional, each a date written `YYYY-MM-DD` (in quotes) or the word `today`. The loader refuses any other component, a bound that is neither, and an earliest date after a latest one.

```markdown
---
type: date
earliest: today
latest: '2027-12-31'
errors:
  required: Enter the arrival date
  invalid: The arrival date must be a real date
  before: The arrival date must be today or later
  after: The arrival date must be in 2027 or earlier
---

# When will the consignment arrive?
```

The date is stored as `YYYY-MM-DD`. Show it back with `{{ arrivalDate | date }}`, which writes "20 January 2027". In `preview.data` write it the same way, as `'2027-01-20'`.

### Reveals

An option on a `radios` or `checkboxes` page can show fields beneath it when it is chosen. List them under `reveal:` on the option, each written like a field of a `form` page (`name`, `label`, `hint`, `optional`, `width`, `autocomplete`, `type`, `errors`), and give each a `sessionKey`, the key its answer is stored under. The loader refuses a revealed field with no `sessionKey`.

```markdown
---
type: radios
options:
  - label: Sale on the commercial market
    value: commercial
  - label: Another reason
    value: other
    reveal:
      - name: other-reason
        sessionKey: otherReason
        label: Say what the reason is
        width: 20
        errors:
          required: Enter the reason for importing
errors:
  required: Select why you are importing
---
```

A revealed field is checked only while its option is chosen. Choosing a different option clears the answers of the fields revealed by the others. A copy variant keeps each option's revealed field names and session keys.

### Task lists

`type: task-list` shows a row for each task, with a status worked out from the answers stored: not started when none of the row's `keys` has an answer, in progress when some have, completed when all have. The rows are in the page's entry in `journey.yaml`; the words are in the page file.

```yaml
- id: tasks
  tasks:
    - id: arrival-date # keys the row's copy in the page file
      page: arrival-date # the page the row opens
      keys: [arrivalDate] # the session keys whose answers make up the status
      when: { key: importReason, isSet: true } # optional: show the row only then
```

```markdown
---
type: task-list
tasks:
  arrival-date:
    title: Enter the arrival date
    hint: When the consignment reaches the border control post
statuses:
  notStarted: Not yet started
  inProgress: In progress
  complete: Completed
---

# Register your consignment
```

The loader refuses a row whose page does not exist, a row with no title, a missing status word and a key no page of the journey stores. Each row also draws an arrow on the flow diagram and the screen wall.

### Add-another lists

A list of items the user adds, changes and removes is two pages: a `type: add-another` page that lists them and asks "Do you need to add another?", and a `type: form` page for one item. The list's entry in `journey.yaml` names the item page and the smallest and largest number of items:

```yaml
- id: transporters
  item: transporter # the page for one item
  field: add-another-transporter
  min: 1
  max: 3
  next: tasks
- id: transporter
  sessionKey: transporters # the list is stored under this key, one object for each item
```

```markdown
---
type: add-another
question: Do you need to add another transporter?
summary: '{{ item.name }}, registration {{ item.registration }}'
options:
  - label: Yes
    value: 'yes'
  - label: No
    value: 'no'
text:
  change: Change
  remove: Remove
errors:
  required: Select yes if you need to add another transporter
  tooFew: Add at least one transporter
---

# Your transporters
```

`summary` is the line shown for each item; `{{ item.name }}` is the item page's field `name` (a field named `vehicle-registration` is `{{ item.vehicleRegistration }}`). "Yes" opens the item page, and saving an item returns to the list. At the largest number the question is not asked and Continue moves on. "No" below the smallest number shows the `tooFew` message. The answer to the question is never stored. In `preview.data`, write the list as an array of objects under the item page's `sessionKey`, and the question's own key (`addAnotherTransporter`) as `'no'`. The loader refuses a list page whose item page is missing, unknown, not a `form` page or without a `sessionKey`, and a `min` or `max` that is missing, not a whole number, or where `min` is above `max`.

### Error messages

`errors:` is a small list of situations and the message to show. The message is used in both the error summary and next to the field.

| Key           | When it shows                          |
| ------------- | -------------------------------------- |
| `required`    | nothing entered, selected or uploaded  |
| `invalid`     | not a number                           |
| `whole`       | not a whole number                     |
| `min` / `max` | number too small or too large          |
| `format`      | email address in the wrong shape       |
| `tooLong`     | more characters than a box's maxLength |
| `tooLarge`    | file over the size limit               |
| `wrongType`   | file extension not allowed             |
| `empty`       | uploaded file has nothing in it        |
| `before`      | a date earlier than `earliest`         |
| `after`       | a date later than `latest`             |
| `tooFew`      | "no" to another item below `min`       |

On a date page `invalid` means a date that does not exist. Any key you leave out falls back to `required`.

### Check your answers rows

```yaml
rows:
  - heading: Your juggling # starts a new titled group of rows
  - key: Years juggling
    value: '{{ yearsJuggling | plural "year" }}'
    change: years-juggling # page the Change link goes to
    changeHidden: how many years you have been juggling # read out by screen readers
  - key: Reference
    value: '{{ applicationReference }}' # no `change` means no Change link
  - key: Phone number
    value: '{{ applicantDetails.phone or "Not given" }}'
  - key: Business name
    value: '{{ account.businessName }}'
    when: { key: account.accountType, equals: company } # row shown only then
  - key: Address
    value:
      lines: # several lines in one value; empty lines are dropped
        - '{{ address.line1 }}'
        - '{{ address.postcode }}'
    change: address
```

Rows that several pages show go in one file: write them in `partials/<name>.md` (only `rows:` in its frontmatter) and put `- include: <name>` where they belong in each page's rows.

A `value` can also be a choice, `{ when: <condition>, then: Added, else: Not added }`, whose `else` may be another choice when there are three or more possibilities, and `change` can be a list of rules so the link goes to a different page depending on an answer (a rule list with no default shows no link when nothing matches).

### Buttons and links at the bottom of a page

```yaml
actions:
  - text: Accept and send
    kind: submit
  - text: Delete
    kind: destructive # red link
    goto: delete-application
```

Kinds: `submit`, `secondary` (grey button, submits the same form), `warning` (red button), `link`, `destructive` (red link), `start`. A `submit` or `secondary` action with a `goto` renders as a button that links there instead of submitting (the "Create your GOV.UK One Login" button). On a question page (radios, input, form, select), `link` and `destructive` actions sit beside the page's button, and a `warning` action turns that button red with its own text (a "Cancel notification" question, say).

## Signing in

The mock GOV.UK One Login, Government Gateway and Defra ID registration pages live once, in `content/shared/one-login/`, `content/shared/government-gateway/` and `content/shared/defra-id/`, and any journey can use them. A journey whose `mockSignIn({ registersDefraAccount: true })` hooks are in place sends an email with "new" in it to the Defra ID pages (`sign-in-to-dashboard` is the example). A journey on the `converted-heroku` layout spreads the `mockSignIn` hooks into its own hooks map, as `app/lib/sign-in-to-dashboard/hooks.js` does. Hooks for a sign-in page the journey does not list are ignored. Any email, user ID and password are accepted. `renew-juggling-licence` is the worked example:

1. List the pages in `journey.yaml` with `shared: one-login` or `shared: government-gateway` (copy the block from the example: the flow between them, and where signing in leads, is each journey's own).
2. Add `signedIn: { key: account, isSet: true }` to `journey.yaml`, so the header shows Sign out once the user has signed in.
3. Ask a developer to add the mock sign in to the journey's hooks (one line, see `app/lib/renew-juggling-licence/hooks.js`).

The account takes the name typed on the Government Gateway name page or, failing that, the research participant's name (see "User research aids"), so `{{ account.fullName }}` and `{{ account.email }}` work in the copy.

## Pages shared by more than one journey

When several journeys begin with the same start page, say, that copy can live once, in `content/shared/pages/`, and each journey lists the page with `shared: true`:

```yaml
pages:
  - id: start
    shared: true # copy comes from content/shared/pages/start.md
    next: what-would-you-like-to-do

  - id: what-would-you-like-to-do
    shared: true
    next:
      - when: { key: journeyType, equals: renew }
        goto: /renew-juggling-licence/sign-in-method # leaves this journey
      - goto: how-many-balls
```

The mock sign in services are shared the same way, each in its own folder so `shared/pages/` stays small. A journey lists those pages with the folder name instead of `true`:

```yaml
- id: one-login-start
  shared: one-login
  next: one-login-email
```

The page ids keep their provider prefix (`one-login-`, `government-gateway-`) because they become URLs in every journey that uses them. A shared page whose button links to another page (`goto:` in its `actions`, or a `[text](./page-id)` link) needs that page listed in the journey too.

The page keeps the journey's own URL, so the homepage cards, the smoke test and the screen wall work as usual. To change the shared copy, edit the file in `content/shared/`; every journey that uses it updates at once. A shared question page carries its own `type`, `field`, `sessionKey`, `options` and `errors` in its frontmatter, so the journeys only decide where each answer goes. A page can also set `serviceName` in its frontmatter (or in `journey.yaml`) to replace the journey's service name in the header and `<title>` on that page alone.

A `goto` that starts with `/` is an exit to another journey. The engine does not check that the page exists there, so **when a newer version becomes the target, update the path in the other journey's `journey.yaml`**. Exits show in the flow diagram as dashed boxes, on the screen wall as a placeholder card, and in `flow.json` under `transitions.offPage`. A page cannot be both shared and have a file of the same name in the journey's own `pages/`; the loader refuses to guess which one you meant.

### Groups on the tools page

The flow diagram and screen wall at `/tools/journeys/<id>` fold each shared provider folder into one purple box ("GOV.UK One Login, 11 screens") on the main journey, and draw the group's own screens and flow in a section of their own further down the page. Nothing needs setting up for that: a page listed with `shared: one-login` belongs to the `one-login` group. To put any other page in a group, give its entry `group: <name>` in `journey.yaml`; to change a group's title, add a `groups:` block:

```yaml
groups:
  one-login:
    title: GOV.UK One Login
```

Inside a group's section, a dashed box is a page of the journey outside the group ("Back in the journey"). The JPG export numbers the screens in the same order, the main journey first, then each group, with a folder per section in the zip; tick or untick sections on the export form to get the main journey on its own, or just one group.

## Borrowing a page from another journey

Sharing is for a page both journeys walk through in order. When a journey only needs to send the user to another journey's page _and get them back_, borrow it instead of copying it:

```yaml
# In a check-answers page's rows: a Change link to another journey's page
rows:
  - key: Years juggling
    value: '{{ yearsJuggling }}'
    change: /apply-juggling-licence/years-juggling

# In actions or a `next` rule: an exit that comes back, `return` names one
# of this journey's summaryPages
actions:
  - text: Delete
    kind: destructive
    goto: /apply-juggling-licence/delete-application
    return: check-your-answers
```

A Change link to another journey carries the way back on its own. For an exit from `actions` or a `next` rule add `return: <page>`. Either way the link opens the borrowed page with `?nav=/<this journey>/<summary page>`, and on that page:

- the Back link and any `goto: $summary` (in `next`, `back` or `actions`, a Cancel link say) return to that summary page, so the borrowed page's own rules still run and its `$navFromSummary` rule brings the user back
- a drop-out page the Change detour leads to keeps the way back, so its Back link returns to the question still in the detour and a different answer goes back to the summary page
- the header shows the borrowing journey's service name and signed-in state, so the user does not see the service change under them
- everything else (URL, session keys, hooks) stays the borrowed journey's

For this to work the borrowed page needs `changeable: true` and a `$navFromSummary` rule ending in `goto: $summary` (not a hard-coded page id). `nav` is only honoured when it names a page of a mounted journey; anything else is ignored. **The same caveat as exits applies: update the paths when a newer version becomes the target.**

## Trying out variations of a page

To try different words or a different layout for a page without a branch, save a copy of its file beside it, with `~` and a short name after the page id, and reword the copy:

```
pages/how-many-balls.md      # the page
pages/how-many-balls~b.md    # an alternative copy of it
```

```markdown
---
variant: With a hint # how the tools page labels this copy (the name after ~ if left out)
description: The same question with a hint explaining what counts # optional: on the Scenarios tab
type: radios
hint: Count the most you can keep in the air for 10 catches in a row.
options:
  - label: 3 or more
    value: three-or-more
  # ...the same options, with the same values
errors:
  required: Select how many balls you can juggle
---

# How many balls can you juggle?
```

The name after the `~` uses lower-case letters, digits and hyphens. A variant is copy only: reword the heading, hint, body, labels, error messages and button as you like, but keep the page's `type`, the `value` of every option, the fields of a form and its `field` and `sessionKey`, because `journey.yaml` branches on those. The loader refuses a variant that changes them and says which file. The one exception: a variant of a check-answers page may leave out its declaration checkbox (`options`), to try the declaration on a page of its own. A shared page varies the same way, with the file beside it in `content/shared/...`, in every journey that shares it. A variant can show one of the page's preview variants (see "Sample answers and scenarios") with `sample: <variant id>`.

Seeing the variants:

- On the screen wall at `/tools/journeys/<id>`, each variant is an orange-topped card right after the page it varies, labelled with its `variant:` name. The ⋯ menu on the page or on a variant has **Compare side by side**, which opens every copy of the page in columns at desktop or mobile width, in the error state if the page has one.
- `?_copy=b` on the page's URL shows that copy once, for that request. The wall and the export use it, so looking at a variant never changes what anyone else sees.
- `?copy=b` shows that copy for the rest of the session: every page that has a `~b` file shows it and the others show their own copy, so a research participant can be walked through variant B end to end. `?copy=default` goes back to the pages' own copy. The Copy link button on a variant's card gives that URL.
- The JPG export saves each variant beside the page as `<page>~b.jpg`.
- The **Scenarios** tab on the tools page (also linked from the journey's homepage card) lists every page's variants, with a Copy link and **Use for the session**.

Variants are for experiments, not handoffs. A variant never appears in a frozen handoff copy or in the "as handed over" export, and editing, adding or removing one turns the page's tag to **Changed since handoff**, as editing the page's own file does. To keep a variant, move its words into the page's own file and delete the variant; to drop one, delete its file. Either shows up without a restart.

## Sample answers and scenarios

`preview.data` in `journey.yaml` holds sample answers for every page, so the screen wall and `?preview=1` show each screen filled in. A page can add its own `preview:` block with `data:` to override them, and `variants:` to show other states of the same screen:

```yaml
- id: check-your-answers
  preview:
    label: Experienced juggler # the standard state's name on the Scenarios tab
    description: Every answer given, phone number included
    variants:
      - id: beginner
        label: A beginner with no phone number
        description: 1 or 2 balls, less than a year, and the phone number left out
        data: { ballCount: one-or-two, yearsJuggling: 0 }
```

Each variant is a card of its own on the wall, opened with `?preview=1&variant=<id>`, and a row on the **Scenarios** tab, for picking one in a research session. A variant with `live: true` opens for real rather than as a preview, at `<page>?_scenario=<id>`: the journey's `session:` answers are cleared, the variant's `data` goes into the session and the participant carries on from the page (see `years-juggling` in the example). `scenarios: { columns: [{ label, key, pages }] }` at the top of `journey.yaml` adds a column to the Scenarios tab showing each scenario's sample answer at `key`.

## User research aids

- **Participant details**: the footer link on every page (or `?participant` on any URL) opens a box where the facilitator types the participant's name and organisation. The journeys' hooks use them wherever the prototype would otherwise make a name up: the example pre-fills the name on "Your details", and the mock sign in uses it for the account. On a journey for staff, `participant: staff` in `journey.yaml` makes the box speak to the participant, who fills it in themselves, and the staff header shows their name and organisation. An embedded preview (`?preview=1&embed=1`, as in the screen wall's iframes, screenshots and the JPG export) does not show the box.
- **Research links**: `research:` on a page in `journey.yaml` adds facilitator shortcuts to a "User research" section at the top of the footer (the email the service would have sent, say):

  ```yaml
  - id: confirmation
    research:
      - text: View the confirmation email
        href: confirmation-email
  ```

  Each opens in a new tab unless `newTab: false`. An `href` is a page of this journey (a query string is fine), a path into another journey when it starts with `/`, or a full URL. `?research=false` on any page hides the section for the session (`?research=true` shows it again). An embedded preview (`?preview=1&embed=1`) never shows the section; a page opened from the screen wall (`?preview=1`) does.

- **Journey-wide research links**: `research:` at the top of `journey.yaml` shows its links on every page, before the page's own.

- **Survey link**: `feedbackUrl:` at the top of `journey.yaml` (or on a page) adds a survey link to the phase banner.
- **Turn errors off**: the footer link (or `?errors=false`) turns validation off for the session, so a participant can click through without filling anything in. Blank answers are then filled from `preview.data`, so keep the sample answers complete enough for every guard to pass.
- **Seeing any screen**: `?preview=1` on any page shows it with the sample answers, without walking the journey. A summary page opened this way keeps its sample answers apart from the visitor's own: its Change links, and the pages they lead through, carry on with the sample answers and never change what the visitor gave. `?preview=1&error=1` shows a question page with its `required` error, and `?preview=1&error=<key>` any other error it defines.
- **Without JavaScript**: `?_nojs` on any journey page shows it as a browser without JavaScript would: components such as details, tabs and the character count stay as their no-JavaScript fallback. It lasts for that request only, so it can go on a shared link.

## Things that need a developer

- Adding, removing or renaming a page (the file name is the page's URL). The running server picks the new page up without a restart.
- Changing where an answer leads (`journey.yaml → next`).
- Changing what a page remembers (`journey.yaml → session`).
- New kinds of block or component.
- Behaviour no setting covers: a reference number made up on submit, looking something up, signing in. That goes in the journey's hooks, `app/lib/<journey>/hooks.js` (see the examples). Changes to hooks, or to `basePath` in `journey.yaml`, need `npm run dev` restarting.

## Handing pages to development

Handing over is optional. Use it when a page is ready for developers to build, and skip it otherwise. Nothing else in the prototype depends on it: a journey with no `handoff:` dates runs, tests and walks the same. Today only the two example journeys (`trade-imports-example` and `apply-juggling-licence`) use it.

When a page's design is ready to build, put the date on its entry in `journey.yaml`:

```yaml
- id: how-many-balls
  handoff: 2026-10-23
```

That one line is the handoff. Anyone can add it, in an editor or on GitHub, and it is fine to hand over one page while the rest of the journey is still moving.

Running the prototype locally, the screen wall can write the line for you: open a card's ⋯ menu and choose **Mark ready for development** (or **Hand over again** once the page has changed since). The menu then says the handoff is not committed yet, with an **Undo** that puts the line back as it was in the last commit; **Remove** takes a committed date out. Nothing is handed over until you commit `journey.yaml` and push it to `main`, as with a date typed by hand. The deployed prototype has no such menu section. A shared page is stamped on the journey handing it over.

What happens next:

- The journey's tools page (`/tools/journeys/<id>`) lists the handed-over pages at the top of the Screens tab and tags each screen **Ready for development**. The homepage card shows how many pages are ready.
- The tag turns yellow, **Changed since handoff**, on its own when the page's markdown, any of its copy variants, or its own `journey.yaml` entry (apart from the `handoff` line) differs from what the commit that wrote the date held. Layout, comments and other pages' entries never count. Put today's date on the page to hand the change over (when the page was already handed over today, the date cannot change, so add a comment after it, `handoff: 2026-10-23 # copy corrected`, and commit: the handoff is the commit that last wrote that line).
- When the date lands on `main`, the Publish workflow tags that commit `handoff/<journey>/<date>`. Anyone can link to the copy as handed over on GitHub (the "Copy at handoff" link on the tools page), and developers can diff two handoffs: `git diff handoff/apply-juggling-licence/2026-10-01 handoff/apply-juggling-licence/2026-10-23 -- content/`.
- Once the date is committed, the page has a frozen URL, `/handoffs/<journey>/latest/<page>` (the "Frozen page" link and the copy-link button on the tools page). It shows the page as handed over however much the live copy moves afterwards, and the whole journey works under it, so Back and Continue stay in the frozen copy: every page under `latest` comes from its own most recent handoff, with a **Frozen** banner in place of the Prototype one, and a page never handed over shows the live copy under a grey **Not handed over** banner so nobody builds it. `/handoffs/<journey>/<date>/<page>` pins the whole journey to that one handoff's commit. Templates and behaviour are always today's: only the content is frozen, and a copy variant is never shown in a frozen copy.

Developers looking for what to build can search the content for `handoff:`.

## Taking a real journey as a snapshot

`tim prototype snapshot <journey> --at <commit>`, or the Take a snapshot page under tools, writes a real journey at a commit as an ordinary content journey in `content/<journey>/`. Change it like any other: nothing in it is read-only.

`snapshots/<journey>/snapshot.json` holds where it came from. The page cards on the journey's tools page show "Not seen rendered" for a page the real frontend's own tests never reach, and "Real rule not modelled" for a real rule the engine cannot say. The cards also list the error states the tests showed, each with its messages and a picture. "Not read from source" marks a field whose name, label or options the real template builds in code, and, when the tests never rendered it, its page is written as a custom page that shows what could be read.

A page the tests rendered that is not a question the engine draws itself is laid out as the real page drew it: a custom page whose words are in its page file `text:` (keyed by their copy keys in the record), whose other text is sample view data in the page entry's `preview.data` (`sampleView`), and whose journey links are listed in `links:`. Its answers, and the status words of a hub row and of the participant's dashboard row, follow the participant: the take's `app/lib/<journey>/hooks.js` shows the sample in preview and before any answer, then the participant's answers and the statuses they give. A status word is changed in the page file's `text:`. A hub row's page that stores nothing, or that a branch rule skips, is counted as done through a `set:` of a done key the take writes on its entry and on the rule. A page the tests rendered that the real flow does not list, such as the hub or an address picker, is written the same way after the flow pages, with no `next:`. It shows on the flow diagram and the screen wall through its own `links:` and the `links:` of the pages that link to it.

The page cards on the tools page show the picture the tests took of each page the real frontend rendered, as well as its error states. The take also writes the frontend's stub data at the commit into `app/data/<journey>/`, and its own stylesheet and images into `app/assets/<journey>/`, which every page of the journey links after the prototype's own styles. A laid-out page that shows a whole list, such as a picker of countries or a table of transporters, loops over the journey's own data, and a check answers page shows a laid-out picker's label for the answer. A page whose data file is missing fails with an error naming the journey, the list and the file.

`tim prototype copy <journey> <name>`, or the Copy this journey button on the journey's tools page, saves a copy of a snapshot journey under a name of your own. The copy has its own address and the same source commit, and its record names the journey it was copied from. `tim prototype not-built-yet <journey>`, or the Work out what is not built yet button, compares the journey with the real frontend at that commit and lists what your changes add or remove, grouped by page, with the requirement ids and titles each one carries. After a move the list also shows what is now built and what was built differently. Both write into `snapshots/<journey>/`, so never edit what they write by hand. `tim prototype real-changes <journey>`, or the Work out the real changes button on the journey's real-changes page, lists what engineering changed on the real frontend since the recorded commit, page by page with a picture before and after, and says how many commits behind the journey is. It writes `snapshots/<journey>/real-changes/`, never edit it by hand; a move removes it and a copy does not take it. The journey's tools page says how many commits behind the branch it is and when that was worked out, or that it has not been worked out yet.

A snapshot journey's `journey.yaml` `preview.data` holds the last answer the frontend's own tests gave each question page, stored as the engine stores it. Where the tests showed that a page's answer decided the next page, the page gets one `next:` rule per answer, ahead of the flow order.

## Adding a new journey

1. Copy `content/apply-juggling-licence/` to `content/<id>/` (the id becomes the URL, `/<id>/...`) and change `id`, `name` and `serviceName` at the top of `journey.yaml`. Delete the pages you do not need from `pages/` and from `journey.yaml`, and take out the `handoff:` dates. The example's hooks (the reference number made on check your answers) live in `app/lib/apply-juggling-licence/hooks.js`: copy that to `app/lib/<id>/hooks.js` too if you keep the page.
2. Give it a `homepage:` block so it lands in the right section on the homepage:

   ```yaml
   homepage:
     family: example # groups versions of one journey: families in app/config/shared/journeys.yaml
     version: 2 # in a versioned family, the highest version is the main card
     status: in-progress # error | in-design | in-progress | building | in-production | testing | tested | experimental | spike | earlier | example; the status picks the homepage section (Current design, Being built, In research, Ideas being explored, Earlier work, Examples for designers)
     order: 1 # optional; cards with an order come first in their section, lowest first
     title: Apply for a juggling licence (V2)
     description: One paragraph shown on the card.
     entryPath: /create-notification # optional; the address under the journey's basePath the card opens, the start page when not set
     changes: # optional "Design changes" bullets; { heading, items } groups are allowed
       - What changed since the last version
   ```

3. Restart `npm run dev`. The journey mounts at `/<id>` (or `basePath` if set), appears on the homepage and at `/tools/journeys/<id>`. Until the restart the homepage shows the card with a "Restart to mount" tag.

The card shows "Last updated": the date of the newest commit in the journey's `content/<id>/`, `app/views/<id>/` and `app/lib/<id>/` folders, kept in the content history manifest for the deployed prototype. A hand-coded journey sets `lastUpdated` in `journeys.yaml`.

Nothing else needs registering: no route file and no entry in `app/config/shared/journeys.yaml` (that file holds the families, and hand-coded journeys if you have any). Bespoke page behaviour goes in `app/lib/<id>/hooks.js`, which is picked up automatically on the next restart.

To try a new version of a journey alongside the old one, copy its folder to a new id (`apply-juggling-licence-2`) and give it the next `version` in the same family.

## Back links

Every new page needs a decision about its Back link. Without `back`, a page goes back to the first page whose `next` leads to it, which is usually right but not always:

- **A page the user reaches from a link in an email** has nothing of the service to go back to: give it `back: []`. Where only some users arrive from an email, list `back` rules for the others and leave out a default, so no rule matches for those who came from the email.
- **A page reached from a link that opens in a new tab** usually has no Back link either.
- **A start page** goes back to the prototype's homepage.

The app refuses to start a journey where a page's Back link (its `back`, or the default) leads to an email page (`layout: email`), naming the page, so the mistake shows up straight away.

## For developers: journey.yaml

```yaml
pages:
  - id: how-many-balls # URL is /<journey>/<id>; copy is pages/<id>.md
    field: ball-count # form field name (kebab-case)
    sessionKey: ballCount # session key (defaults to camelCase of field)
    changeable: true # can be reached from check your answers with ?change=true
    next: # first matching rule wins; the last has no `when`
      - when: { key: ballCount, equals: none }
        goto: ineligible
      - when: { key: $navFromSummary, truthy: true }
        goto: $summary
      - goto: juggling-objects
```

Journey keys beside `pages`: `id`, `name`, `serviceName`, `text` (words every page of the journey shares, keyed as a page file's own `text:` is; a page file's `text:` overrides one), `start` (the first page's id), `basePath`, `summaryPage` or `summaryPages` (every page with Change links; a rule's `goto: $summary` returns to whichever one the user came from, which may be in another journey when the page is borrowed), `signedIn` (a condition: the header shows the user as signed in, with a Sign out link to the `SIGN_OUT` route a hook registers), `session` (every key the journey writes; `clears: $session` expands to it), `preview` (see "Sample answers and scenarios"; `preview.signedInFrom` lists the pages signing in leads to, so the header shows Sign out only from there on, and `preview.signedOutAt` the pages a user who has signed out starts signing in again from, which the header treats as signed out), `scenarios`, `groups`, `homepage`, `layout` (the default for every page), `participant` (`staff`, see "User research aids") and `header` for the `staff` and `converted-heroku` layouts (the second reads `menu.links` as the items of its service navigation, the items a journey's hooks set for a request (`res.locals.headerItems`) in their place when the visitor is signed in, `account` (shown when signed in) at the end of the bar, and `homePage` as the service name's link):

```yaml
header:
  organisation: Juggling Licensing Authority # under the user's name in the account toggle
  homePage: applications # where the service name links
  account: # links in the account panel
    - { text: Your account, href: '#' }
    - { text: Sign out, href: $signOut } # the sign-out route a hook registers
  menu:
    links: # page ids (a ?query after one is kept), absolute paths or '#'
      - { text: Applications, href: applications }
```

Canned data a journey's pages look things up in (a list of applications, say) can sit beside `journey.yaml` as YAML; its hooks read it.

Condition operators: `equals`, `notEquals`, `in`, `notIn`, `includes` (a checkboxes answer holds any of the values listed), `gt`, `gte`, `lt`, `lte`, `between`, `truthy`, `falsy`, `isSet`. Combine with `all:`, `any:`, `not:`. Engine values: `$navFromSummary`, `$isChange`, `$preview`, `$borrowed` (the page was opened from another journey's summary page, see "Borrowing a page from another journey").

A condition that names an operator the engine does not know (`equlas`, say) is refused when the journey loads, wherever it is written: a `when`, a row's `when`, a `:::if`. A journey that fails to load stops only itself: the homepage and every other journey carry on, and the tools page shows what is wrong.

Other page keys:

- `handoff: YYYY-MM-DD`: the page's design was handed to development on that date (see "Handing pages to development")
- `shared: true` or `shared: <folder>`: the copy comes from `content/shared/pages/<id>.md` or `content/shared/<folder>/<id>.md`
- `back`: a page id, absolute path, or a rule list; it wins over the Back-to-the-summary shortcut a `changeable` page gets. `back: []`, or a rule list where no rule matches, means no Back link
- `guard`: a condition plus `redirect`, for a page that needs earlier answers
- `store`: map an option's `value` to what the session stores, for booleans and the like; prefer a `value` on the option in the page file
- `set`: write values on submit; also allowed on a rule
- `clears`: a list of keys, or `$session`
- `handler: custom`: marks a page that has hooks
- `template`: a hand-written view for `type: custom`
- `links`: the pages a hand-written template links to, each a page id, a path that starts with `/`, or `{ goto, text }`; they draw arrows on the flow diagram and the screen wall, and the template makes the links itself
- `ownRow: true`: the screen wall gives the page a row of its own, straight below the page that leads to it, rather than placing it along that page's row (a page only one button reaches, say)
- `endsWalkthrough: true`: the walkthrough's standard story ends on this page; [docs/walkthroughs.md](../docs/walkthroughs.md) says when to set it
- `feedbackUrl`: the survey the phase banner links to (also a journey key)
- `layout`: see "Settings by page type"
- `remember: false`: never write the answer to the session; pair it with a field name starting `_` so the kit's own auto-store skips it too, as the password pages do
- `accept` and `maxSize` for uploads, `min` and `max` for numbers
- `research`: see "User research aids"
- `group`: see "Groups on the tools page"

A `next` rule or an action whose `goto` leaves for another journey can add `return: <page id>` so that journey's page comes back here (see "Borrowing a page from another journey"). `$summary` is allowed wherever a `goto` is: `next`, `back` and `actions`.

- `component`, `earliest`, `latest`: a `date` page's component and bounds (see "Dates")
- `tasks`: a `task-list` page's rows (see "Task lists")
- `item`: an `add-another` page's item page; its `min` and `max` are the smallest and largest number of items, and the list is stored under the item page's `sessionKey` (see "Add-another lists")

Hooks (`app/lib/<journey>/hooks.js`) are per journey, so a shared page such as `one-login-password` only does something in the journeys that give it a hook. Every key is a page id, with:

- `routes(router, journey)`: extra endpoints, run once
- `load(ctx)`: before the page is built; may put data in the session and return `{ redirect }`
- `get(ctx, model)`: after; can add to the render model and return `{ redirect }`
- `getOnError: true`: runs `get` on a failed post's page too
- `validate(ctx)`: returns `{ ok, value }` or `{ ok: false, error }`
- `process(ctx, value)`: after validation, on submit; returns `{ redirect }` or `{ error }`

Journey-wide keys are `context(ctx)` on every page before anything else, `routes(router, journey)` for endpoints that belong to no page (the sign-out route), `scenario(ctx)` after a live scenario has put its answers in the session, and `preview(ctx)` when a page opens with `?preview=1`, with the preview's answers as `data` and the sample answers as `sample`.

The engine mounts one dispatcher under the journey's `basePath`. Every request loads the definition again (cached by file modification time) and finds the page by path, so edits to `content/` show up without a restart; only the `basePath` and hook routes are fixed at boot.

The page types `date`, `task-list` and `add-another`, and reveals on radios and checkboxes, live in `app/lib/journey-engine/page-types/`, one file for each, behind one `index.js` the loader, validation and router ask. The `longDate` function there is the one owner of showing a stored date as "1 January 2027".

`?preview=1` on a summary page (one listed in `summaryPage` or `summaryPages`) seeds a preview store with the sample answers, kept apart from the visitor's own. Its Change links, and the pages they lead through, carry the preview marker, so someone opening a shared link to check your answers can follow a Change link, find the page already answered and come back with the row updated, and the visitor's own answers are never touched. Any other page leaves the session alone, as does an embedded preview.

`?copy=<name>` shows the page's copy variant for the session; `?_copy=<name>` for that request only (the kit never stores a query key that starts with `_`, which is why the screen wall, the compare page and the export use it). A frozen handoff copy ignores both. In the engine, `copyVariantFor` in `router.js` swaps the variant's page object in before the page is handled, so hooks, validation and rules see the page's own id, path and `next` with the variant's copy.

The definition is validated on load. A broken file fails loudly with every problem listed, both on `npm run dev` and on the journey's homepage card and `/tools/journeys/<id>` page.
