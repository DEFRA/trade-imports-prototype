// From DEFRA/content-driven-prototype and DEFRA/nrf-prototypes (MIT/OGL, see LICENSES/)

const fs = require('fs')
const path = require('path')
const { loadYaml } = require('./yaml')
const { validateCondition } = require('./expressions')
const { extractHeading, parseIfParams } = require('./markdown')
const { isHandoffDate } = require('./history')
const { limitsOf } = require('./limits')
const pageTypes = require('./page-types')
const revealType = require('./page-types/reveal')

const CONTENT_DIR = path.join(__dirname, '../../../content')
const SHARED_DIR = path.join(CONTENT_DIR, 'shared')
const SHARED_PAGES_DIR = path.join(SHARED_DIR, 'pages')

const TYPES = [
  'start',
  'content',
  'radios',
  'checkboxes',
  'input',
  'number',
  'email',
  'textarea',
  'file-upload',
  'password',
  'form',
  'select',
  'check-answers',
  'confirmation',
  'document',
  'custom',
  ...pageTypes.TYPES
]

const QUESTION_TYPES = [
  'radios',
  'checkboxes',
  'input',
  'number',
  'email',
  'textarea',
  'password',
  'form',
  'select',
  'file-upload',
  ...pageTypes.QUESTION_TYPES
]

const TEMPLATE_BY_TYPE = {
  start: 'journey-engine/start-page',
  content: 'journey-engine/content',
  radios: 'journey-engine/radios',
  checkboxes: 'journey-engine/checkboxes',
  input: 'journey-engine/input',
  number: 'journey-engine/input',
  email: 'journey-engine/input',
  textarea: 'journey-engine/textarea',
  password: 'journey-engine/password',
  form: 'journey-engine/form',
  select: 'journey-engine/select',
  'file-upload': 'journey-engine/file-upload',
  'check-answers': 'journey-engine/check-answers',
  confirmation: 'journey-engine/confirmation',
  document: 'journey-engine/document',
  ...pageTypes.TEMPLATE_BY_TYPE
}

const LAYOUTS = [
  'default',
  'staff',
  'one-login',
  'government-gateway',
  'defra-id',
  'defra-account',
  'document',
  'email',
  'converted-heroku'
]

const { SUMMARY_TARGET, findReferrer } = require('./back-link')

const cache = new Map()

function camelCase(value) {
  return String(value || '').replace(/-([a-z0-9])/g, (m, c) => c.toUpperCase())
}

function upperSnake(value) {
  return String(value || '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .toUpperCase()
}

function isDivider(option) {
  return typeof option === 'object' && option.divider !== undefined
}

function isQuestionType(type) {
  return QUESTION_TYPES.includes(type)
}

/**
 * A check-your-answers page can carry a confirmation checkbox (`options`
 * plus a `field`). It is not a question type, so other CYA pages stay as
 * they are; this is only the declaration box before submit.
 */
function hasCheckAnswersCheckboxes(page) {
  return (
    page.type === 'check-answers' &&
    Boolean(page.field) &&
    ((page.content && page.content.options) || []).length > 0
  )
}

/**
 * Split a markdown file into { frontmatter, body }. Frontmatter is an
 * optional leading block delimited by `---` lines and parsed as YAML.
 */
function parseMarkdownFile(source, file) {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/)
  if (!match) {
    return { frontmatter: {}, body: source }
  }
  let frontmatter = {}
  try {
    frontmatter = loadYaml(match[1]) || {}
  } catch (error) {
    throw new Error(`${file}: invalid frontmatter YAML (${error.message})`)
  }
  return { frontmatter, body: match[2] }
}

function journeyDir(journeyId, contentDir = CONTENT_DIR) {
  return path.join(contentDir, journeyId)
}

function sharedDirs(contentDir = CONTENT_DIR) {
  const sharedDir = path.join(contentDir, 'shared')
  if (!fs.existsSync(sharedDir)) {
    return []
  }
  return fs
    .readdirSync(sharedDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(sharedDir, entry.name))
}

function signatureFor(journeyId, contentDir = CONTENT_DIR) {
  const dir = journeyDir(journeyId, contentDir)
  const files = [path.join(dir, 'journey.yaml')]
  for (const pagesDir of [
    path.join(dir, 'pages'),
    path.join(dir, 'partials'),
    ...sharedDirs(contentDir)
  ]) {
    if (fs.existsSync(pagesDir)) {
      for (const name of fs.readdirSync(pagesDir)) {
        files.push(path.join(pagesDir, name))
      }
    }
  }
  return files
    .map((file) => {
      try {
        return `${file}:${fs.statSync(file).mtimeMs}`
      } catch (error) {
        return `${file}:missing`
      }
    })
    .join('|')
}

function normaliseRules(raw, where, problems, options = {}) {
  if (raw === undefined || raw === null) {
    return undefined
  }
  if (typeof raw === 'string') {
    return [{ goto: raw }]
  }
  if (!Array.isArray(raw)) {
    problems.push(`${where}: must be a page id or a list of rules`)
    return []
  }
  const rules = raw.map((rule, i) => {
    if (typeof rule === 'string') {
      return { goto: rule }
    }
    if (!rule || typeof rule !== 'object' || !rule.goto) {
      problems.push(`${where}[${i}]: each rule needs a 'goto'`)
      return { goto: '' }
    }
    problems.push(...validateCondition(rule.when, `${where}[${i}].when`))
    return rule
  })
  if (!options.noDefault && rules.length && rules[rules.length - 1].when) {
    problems.push(`${where}: the last rule must have no 'when' (a default)`)
  }
  return rules
}

const FIELD_TYPES = ['text', 'tel', 'email', 'textarea', 'password']

function buildFields(raw, type, where, problems) {
  if (type !== 'form') {
    return []
  }
  if (!Array.isArray(raw) || raw.length === 0) {
    problems.push(`${where}: 'form' pages need a non-empty 'fields' list`)
    return []
  }
  const names = new Set()
  return raw.map((field, i) => {
    const f = field && typeof field === 'object' ? field : { name: field }
    if (!f.name) {
      problems.push(`${where}.fields[${i}]: needs a 'name'`)
    }
    if (!f.label) {
      problems.push(`${where}.fields[${i}]: needs a 'label'`)
    }
    if (names.has(f.name)) {
      problems.push(`${where}.fields[${i}]: duplicate name '${f.name}'`)
    }
    names.add(f.name)
    const fieldType = f.type || 'text'
    if (!FIELD_TYPES.includes(fieldType)) {
      problems.push(
        `${where}.fields[${i}]: unknown type '${fieldType}' (expected one of ${FIELD_TYPES.join(', ')})`
      )
    }
    let classes = ''
    if (typeof f.width === 'number') {
      classes = `govuk-input--width-${f.width}`
    } else if (f.width) {
      classes = `govuk-!-width-${f.width}`
    }
    return {
      name: String(f.name || ''),
      key: camelCase(f.name),
      label: f.label || f.name,
      hint: f.hint,
      optional: Boolean(f.optional),
      autocomplete: f.autocomplete,
      classes,
      type: fieldType,
      maxLength: f.maxLength,
      rows: f.rows,
      errors: f.errors || {}
    }
  })
}

function expandRows(rows, journey, where, problems) {
  const expanded = []
  for (const row of rows || []) {
    if (!row || row.include === undefined) {
      expanded.push(row)
      continue
    }
    const name = String(row.include)
    const file = path.join(
      journeyDir(journey.id, journey.contentDir || CONTENT_DIR),
      'partials',
      `${name}.md`
    )
    if (!fs.existsSync(file)) {
      problems.push(`${where}.rows: missing partial partials/${name}.md`)
      continue
    }
    const { frontmatter } = parseMarkdownFile(
      fs.readFileSync(file, 'utf8'),
      file
    )
    const included = frontmatter.rows || []
    if (included.some((item) => item && item.include !== undefined)) {
      problems.push(`partials/${name}.md: a partial cannot include another`)
    }
    expanded.push(
      ...included.filter((item) => item && item.include === undefined)
    )
  }
  return expanded
}

function buildPage(entry, journey, problems, from = {}) {
  const id = entry.id
  const variantId = from.variantId || null
  const fileName = variantId ? `${id}~${variantId}.md` : `${id}.md`
  const where = variantId ? `pages.${id}~${variantId}` : `pages.${id}`
  const shared =
    typeof entry.shared === 'string' ? entry.shared : Boolean(entry.shared)
  const sharedFolder = shared === true ? 'pages' : shared
  const contentDir = journey.contentDir || CONTENT_DIR
  const localFile = path.join(
    journeyDir(journey.id, contentDir),
    'pages',
    `${id}.md`
  )
  const pageFile =
    from.file ||
    (shared
      ? path.join(contentDir, 'shared', sharedFolder, `${id}.md`)
      : localFile)
  const contentFile = path.relative(path.dirname(contentDir), pageFile)
  let frontmatter = {}
  let body = ''
  if (fs.existsSync(pageFile)) {
    const parsed = parseMarkdownFile(
      fs.readFileSync(pageFile, 'utf8'),
      pageFile
    )
    frontmatter = parsed.frontmatter
    body = parsed.body
  } else if (shared) {
    problems.push(
      `${where}: missing shared content file shared/${sharedFolder}/${id}.md`
    )
  } else {
    problems.push(`${where}: missing content file pages/${id}.md`)
  }
  if (!variantId && shared && fs.existsSync(localFile)) {
    problems.push(
      `${where}: is marked shared but pages/${id}.md also exists; delete one of them`
    )
  }

  const type = frontmatter.type || entry.type || 'content'
  if (!TYPES.includes(type)) {
    problems.push(
      `${where}: unknown type '${type}' (expected one of ${TYPES.join(', ')})`
    )
  }
  if (frontmatter.type && entry.type && frontmatter.type !== entry.type) {
    problems.push(
      `${where}: type '${entry.type}' in journey.yaml disagrees with '${frontmatter.type}' in pages/${fileName}`
    )
  }

  const handoff =
    entry.handoff === undefined || entry.handoff === null
      ? null
      : entry.handoff instanceof Date
        ? entry.handoff.toISOString().slice(0, 10)
        : String(entry.handoff)
  if (handoff !== null && !isHandoffDate(handoff)) {
    problems.push(
      `${where}: handoff '${handoff}' should be a date written YYYY-MM-DD`
    )
  }

  const field = entry.field || frontmatter.field
  if (isQuestionType(type) && type !== 'form' && !field) {
    problems.push(`${where}: '${type}' pages need a 'field'`)
  }
  if (
    type === 'check-answers' &&
    (frontmatter.options || []).length &&
    !field
  ) {
    problems.push(`${where}: check-answers pages with options need a 'field'`)
  }

  const layout =
    entry.layout ||
    frontmatter.layout ||
    (type === 'document' ? 'document' : journey.layout || 'default')
  if (!LAYOUTS.includes(layout)) {
    problems.push(
      `${where}: unknown layout '${layout}' (expected one of ${LAYOUTS.join(', ')})`
    )
  }

  const remember =
    entry.remember !== undefined
      ? entry.remember !== false
      : frontmatter.remember !== false

  const fields = buildFields(frontmatter.fields, type, where, problems)
  const research = (journey.research || []).concat(
    buildResearchLinks(entry.research, journey, where, problems)
  )
  let sessionKey =
    entry.sessionKey ||
    frontmatter.sessionKey ||
    (field ? camelCase(field) : undefined)
  if (type === 'form' && !sessionKey && remember) {
    problems.push(
      `${where}: 'form' pages need a 'sessionKey' to store their answers under`
    )
  }
  if (!remember) {
    sessionKey = undefined
  }

  let template = entry.template || TEMPLATE_BY_TYPE[type]
  if (type === 'custom' && !entry.template) {
    problems.push(`${where}: custom pages need a 'template'`)
    template = 'journey-engine/content'
  }

  const { heading, body: bodyMarkdown } = extractHeading(body)
  const bodyHeading = (bodyMarkdown.match(/^#\s+(.+)$/m) || [])[1]

  const next = normaliseRules(entry.next, `${where}.next`, problems)
  const back =
    typeof entry.back === 'string'
      ? entry.back
      : normaliseRules(entry.back, `${where}.back`, problems, {
          noDefault: true
        })

  if (entry.guard) {
    const { redirect, ...condition } = entry.guard
    problems.push(...validateCondition(condition, `${where}.guard`))
    if (!redirect) {
      problems.push(`${where}.guard: needs a 'redirect' page id`)
    }
  }

  let clears = entry.clears
  if (clears === '$session') {
    clears = journey.session
  }

  const errors = frontmatter.errors || {}
  const optionEntries = frontmatter.options || []
  const options = optionEntries
    .map((option, i) => ({ option, i }))
    .filter(({ option }) => !isDivider(option))
    .map(({ option, i }) => {
      if (typeof option === 'string') {
        return { label: option, value: option }
      }
      const { reveal, ...settings } = option
      return {
        ...settings,
        value: option.value !== undefined ? option.value : option.label,
        revealedFields: revealType.revealedFieldsOf(
          option,
          `${where}.options[${i}]`,
          { buildFields, problems }
        )
      }
    })
  const dividers = optionEntries.flatMap((option, i) =>
    isDivider(option)
      ? [
          {
            text: String(option.divider),
            beforeOption: optionEntries
              .slice(0, i)
              .filter((earlier) => !isDivider(earlier)).length
          }
        ]
      : []
  )
  const text = { ...journey.text, ...frontmatter.text }
  const typeSettings = pageTypes.pageSettings(type, {
    entry,
    frontmatter,
    text,
    where,
    problems
  })

  const page = {
    id,
    path: `${journey.basePath}/${id}`,
    shared,
    group: entry.group || (typeof shared === 'string' ? shared : undefined),
    contentFile,
    handoff,
    copyVariant: variantId
      ? {
          id: variantId,
          label: frontmatter.variant ? String(frontmatter.variant) : variantId,
          description: frontmatter.description
            ? String(frontmatter.description)
            : null,
          sample: frontmatter.sample ? String(frontmatter.sample) : null
        }
      : null,
    copyVariants: [],
    serviceName: entry.serviceName || frontmatter.serviceName,
    feedbackUrl: entry.feedbackUrl,
    type,
    layout,
    field,
    sessionKey,
    remember,
    template,
    changeable: Boolean(entry.changeable),
    handler: entry.handler,
    guard: entry.guard,
    next,
    back,
    clears,
    set: entry.set,
    store: entry.store,
    accept: entry.accept || frontmatter.accept,
    maxSize: entry.maxSize,
    ...limitsOf({ entry, frontmatter }),
    preview: entry.preview || frontmatter.preview || {},
    research,
    links: buildLinks(entry.links, `${where}.links`, problems),
    ownRow: entry.ownRow === true,
    endsWalkthrough: entry.endsWalkthrough === true,
    ...typeSettings.page,
    content: {
      title: frontmatter.title || heading || bodyHeading || id,
      heading: heading || bodyHeading || frontmatter.title || id,
      headingInBody: heading === null && Boolean(bodyHeading),
      caption: frontmatter.caption,
      bodyFirst: Boolean(frontmatter.bodyFirst),
      legend: frontmatter.legend,
      hint: frontmatter.hint,
      label: frontmatter.label,
      labelHidden: Boolean(frontmatter.labelHidden),
      placeholder: frontmatter.placeholder,
      options,
      dividers,
      errors,
      button: frontmatter.button || 'Continue',
      inputType: frontmatter.inputType,
      width: frontmatter.width,
      autocomplete: frontmatter.autocomplete,
      spellcheck: frontmatter.spellcheck,
      optional: Boolean(frontmatter.optional),
      lines: frontmatter.lines,
      maxLength: frontmatter.maxLength,
      fields,
      rows: expandRows(frontmatter.rows, journey, where, problems),
      actions: frontmatter.actions || [],
      panel: frontmatter.panel,
      text,
      body: bodyMarkdown,
      ...typeSettings.content
    }
  }
  if (!variantId) {
    page.copyVariants = buildCopyVariants(
      entry,
      journey,
      problems,
      page,
      pageFile
    )
  }
  return page
}

const COPY_VARIANT_ID = /^[a-z0-9-]+$/

function buildCopyVariants(entry, journey, problems, page, pageFile) {
  const dir = path.dirname(pageFile)
  if (!fs.existsSync(dir)) {
    return []
  }
  const prefix = `${entry.id}~`
  return fs
    .readdirSync(dir)
    .filter((name) => name.startsWith(prefix) && name.endsWith('.md'))
    .sort()
    .map((name) => {
      const variantId = name.slice(prefix.length, -'.md'.length)
      const where = `pages.${entry.id}~${variantId}`
      if (!COPY_VARIANT_ID.test(variantId)) {
        problems.push(
          `${where}: a variant's name (after the ~) uses lower-case letters, digits and hyphens only`
        )
      }
      const variant = buildPage(entry, journey, problems, {
        file: path.join(dir, name),
        variantId
      })
      checkCopyOnly(page, variant, where, problems)
      return {
        id: variantId,
        label: variant.copyVariant.label,
        description: variant.copyVariant.description,
        contentFile: variant.contentFile,
        page: variant
      }
    })
}

function checkCopyOnly(page, variant, where, problems) {
  const list = (items) => (items.length ? items.sort().join(', ') : 'none')
  if (variant.type !== page.type) {
    problems.push(
      `${where}: a variant keeps the page's type ('${page.type}', not '${variant.type}')`
    )
  }
  const values = (p) => p.content.options.map((option) => String(option.value))
  const dropsDeclaration =
    page.type === 'check-answers' && values(variant).length === 0
  if (!dropsDeclaration && list(values(variant)) !== list(values(page))) {
    problems.push(
      `${where}: a variant keeps the options' values (${list(values(page))}); reword the labels, not the values`
    )
  }
  const names = (p) => (p.content.fields || []).map((field) => field.name)
  if (list(names(variant)) !== list(names(page))) {
    problems.push(
      `${where}: a variant keeps the form's fields (${list(names(page))})`
    )
  }
  const revealProblem = revealType.copyOnlyProblem(page, variant, where)
  if (revealProblem) {
    problems.push(revealProblem)
  }
  if (variant.field !== page.field || variant.sessionKey !== page.sessionKey) {
    problems.push(
      `${where}: a variant keeps the page's field and sessionKey; set them in journey.yaml or the default file only`
    )
  }
  const sample = variant.copyVariant.sample
  const samples = ((page.preview && page.preview.variants) || []).map(
    (item) => item.id
  )
  if (sample && !samples.includes(sample)) {
    problems.push(
      `${where}: 'sample: ${sample}' names none of the page's preview variants in journey.yaml (${list(samples)})`
    )
  }
}

function buildResearchLinks(entries, journey, where, problems) {
  if (entries === undefined) {
    return []
  }
  if (!Array.isArray(entries)) {
    problems.push(`${where}.research: expected a list of { text, href }`)
    return []
  }
  return entries.flatMap((link, i) => {
    if (!link || typeof link !== 'object' || !link.text || !link.href) {
      problems.push(`${where}.research[${i}]: needs 'text' and 'href'`)
      return []
    }
    const href = String(link.href)
    const absolute = href.startsWith('/') || /^https?:\/\//.test(href)
    return [
      {
        text: String(link.text),
        href: absolute ? href : `${journey.basePath}/${href}`,
        newTab: link.newTab !== false
      }
    ]
  })
}

function buildLinks(raw, where, problems) {
  if (raw === undefined) {
    return []
  }
  if (!Array.isArray(raw)) {
    problems.push(`${where}: expected a list of page ids or { goto, text }`)
    return []
  }
  return raw.map((link, i) => {
    const goto = typeof link === 'string' ? link : link && link.goto
    if (!goto) {
      problems.push(`${where}[${i}]: needs a 'goto' page id`)
    }
    return {
      goto: String(goto || ''),
      text: link && link.text ? String(link.text) : 'link'
    }
  })
}

function validateTargets(journey, problems) {
  const ids = new Set(journey.pages.map((p) => p.id))
  const check = (target, where) => {
    if (!target) {
      return
    }
    if (target.startsWith('/') || target === SUMMARY_TARGET) {
      return
    }
    if (!ids.has(target)) {
      problems.push(`${where}: unknown page '${target}'`)
    }
  }
  const checkReturn = (rule, where) => {
    if (!rule || rule.return === undefined) {
      return
    }
    if (!ids.has(rule.return)) {
      problems.push(`${where}.return: unknown page '${rule.return}'`)
    }
    if (!rule.goto || !rule.goto.startsWith('/')) {
      problems.push(
        `${where}.return: only applies to a 'goto' that leaves for another journey (an absolute path)`
      )
    }
  }
  if (!ids.has(journey.start)) {
    problems.push(`start: unknown page '${journey.start}'`)
  }
  for (const id of journey.summaryPages) {
    if (!ids.has(id)) {
      problems.push(`summaryPages: unknown page '${id}'`)
    }
  }
  for (const page of journey.pages) {
    const where = `pages.${page.id}`
    ;(page.links || []).forEach((link, i) => {
      check(link.goto, `${where}.links[${i}]`)
    })
    ;(page.next || []).forEach((rule, i) => {
      check(rule.goto, `${where}.next[${i}]`)
      checkReturn(rule, `${where}.next[${i}]`)
    })
    if (typeof page.back === 'string') {
      check(page.back, `${where}.back`)
    } else {
      ;(page.back || []).forEach((rule, i) =>
        check(rule.goto, `${where}.back[${i}]`)
      )
    }
    if (page.guard) {
      check(page.guard.redirect, `${where}.guard.redirect`)
    }
    page.content.rows.forEach((row, i) => {
      if (typeof row.change === 'string') {
        check(row.change, `${where}.rows[${i}].change`)
      } else if (Array.isArray(row.change)) {
        row.change.forEach((rule, j) =>
          check(rule.goto, `${where}.rows[${i}].change[${j}]`)
        )
      }
    })
    page.content.actions.forEach((action, i) => {
      check(action.goto, `${where}.actions[${i}].goto`)
      checkReturn(action, `${where}.actions[${i}]`)
    })
  }
}

/**
 * The answers a journey branches on must be answers its pages can give.
 */
const CHOICE_TYPES = ['radios', 'checkboxes']
const VALUE_OPERATORS = ['equals', 'notEquals', 'in', 'notIn', 'includes']

function validateChoiceValues(journey, problems) {
  const list = (values) => [...values].map((v) => `'${v}'`).join(', ')
  const storedValue = (page, value) =>
    page.store && Object.prototype.hasOwnProperty.call(page.store, value)
      ? page.store[value]
      : value

  const choices = new Map()
  for (const page of journey.pages) {
    if (!CHOICE_TYPES.includes(page.type) || !page.sessionKey) {
      continue
    }
    const entry = choices.get(page.sessionKey) || {
      values: new Set(),
      pages: []
    }
    entry.pages.push(page.id)
    for (const option of page.content.options) {
      entry.values.add(String(storedValue(page, option.value)))
    }
    choices.set(page.sessionKey, entry)

    const optionValues = page.content.options.map((o) => String(o.value))
    for (const key of Object.keys(page.store || {})) {
      if (!optionValues.includes(String(key))) {
        problems.push(
          `pages.${page.id}.store: '${key}' matches no option in ${page.contentFile} (the options' values are ${list(optionValues)})`
        )
      }
    }
  }

  for (const page of journey.pages) {
    const sets = [page.set, ...(page.next || []).map((rule) => rule.set)]
    for (const set of sets) {
      for (const [key, value] of Object.entries(set || {})) {
        if (choices.has(key)) {
          choices.get(key).values.add(String(value))
        }
      }
    }
  }

  const check = (condition, where) => {
    if (!condition || typeof condition !== 'object') {
      return
    }
    for (const comb of ['all', 'any']) {
      if (Array.isArray(condition[comb])) {
        condition[comb].forEach((c, i) => check(c, `${where}.${comb}[${i}]`))
        return
      }
    }
    if (condition.not) {
      check(condition.not, `${where}.not`)
      return
    }
    const key = condition.key
    if (
      typeof key !== 'string' ||
      key.startsWith('$') ||
      key.includes('.') ||
      !choices.has(key)
    ) {
      return
    }
    const { values, pages } = choices.get(key)
    for (const op of VALUE_OPERATORS) {
      if (condition[op] === undefined) {
        continue
      }
      for (const literal of [].concat(condition[op])) {
        if (!values.has(String(literal))) {
          problems.push(
            `${where}: '${key}' is compared with '${literal}' but no option on ${pages.join(', ')} can store it (the options store ${list(values)})`
          )
        }
      }
    }
  }

  for (const page of journey.pages) {
    const where = `pages.${page.id}`
    ;(page.next || []).forEach((rule, i) =>
      check(rule.when, `${where}.next[${i}].when`)
    )
    if (Array.isArray(page.back)) {
      page.back.forEach((rule, i) =>
        check(rule.when, `${where}.back[${i}].when`)
      )
    }
    if (page.guard) {
      const { redirect, ...condition } = page.guard
      check(condition, `${where}.guard`)
    }
    const checkRowCondition = (condition, place) => {
      problems.push(...validateCondition(condition, place))
      check(condition, place)
    }
    page.content.rows.forEach((row, i) => {
      checkRowCondition(row.when, `${where}.rows[${i}].when`)
      let value = row.value
      while (value && typeof value === 'object' && value.when) {
        checkRowCondition(value.when, `${where}.rows[${i}].value.when`)
        value = value.else
      }
      if (Array.isArray(row.change)) {
        row.change.forEach((rule, j) =>
          checkRowCondition(rule.when, `${where}.rows[${i}].change[${j}].when`)
        )
      }
      if (row.changeHidden && typeof row.changeHidden === 'object') {
        checkRowCondition(
          row.changeHidden.when,
          `${where}.rows[${i}].changeHidden.when`
        )
      }
    })
    for (const match of page.content.body.matchAll(/^:{3,}if\s+(.+)$/gm)) {
      checkRowCondition(
        parseIfParams(match[1]),
        `${page.contentFile} ':::if ${match[1]}'`
      )
    }
  }

  const pageIds = new Set(journey.pages.map((page) => page.id))
  for (const key of ['signedInFrom', 'signedOutAt']) {
    for (const id of journey.preview?.[key] || []) {
      if (!pageIds.has(id)) {
        problems.push(`preview.${key}: unknown page '${id}'`)
      }
    }
  }

  const sample = (journey.preview && journey.preview.data) || {}
  for (const [key, value] of Object.entries(sample)) {
    if (!choices.has(key)) {
      continue
    }
    const { values, pages } = choices.get(key)
    for (const one of [].concat(value)) {
      if (!values.has(String(one))) {
        problems.push(
          `preview.data.${key}: '${one}' is not an answer ${pages.join(', ')} can store (the options store ${list(values)})`
        )
      }
    }
  }
}

function build(journeyId, options = {}) {
  const contentDir = options.contentDir || CONTENT_DIR
  const dir = journeyDir(journeyId, contentDir)
  const yamlFile = path.join(dir, 'journey.yaml')
  if (!fs.existsSync(yamlFile)) {
    throw new Error(`Journey '${journeyId}' not found (no ${yamlFile})`)
  }
  const raw = loadYaml(fs.readFileSync(yamlFile, 'utf8')) || {}
  const problems = []

  const summaryPages = []
    .concat(raw.summaryPages || raw.summaryPage || [])
    .filter(Boolean)
  if (raw.signedIn !== undefined) {
    problems.push(...validateCondition(raw.signedIn, 'signedIn'))
  }
  if (raw.layout !== undefined && !LAYOUTS.includes(raw.layout)) {
    problems.push(
      `layout: unknown layout '${raw.layout}' (expected one of ${LAYOUTS.join(', ')})`
    )
  }
  if (raw.participant !== undefined && raw.participant !== 'staff') {
    problems.push(
      `participant: unknown value '${raw.participant}' (leave it out, or 'staff')`
    )
  }

  const journey = {
    id: raw.id || journeyId,
    basePath: options.basePath || raw.basePath || `/${raw.id || journeyId}`,
    contentDir,
    name: raw.name || journeyId,
    serviceName: raw.serviceName || raw.name || journeyId,
    feedbackUrl: raw.feedbackUrl,
    start: raw.start || 'start',
    summaryPage: summaryPages[0],
    summaryPages,
    signedIn: raw.signedIn,
    session: raw.session || [],
    text: raw.text || {},
    preview: raw.preview || { data: {} },
    homepage: raw.homepage || {},
    layout: raw.layout,
    header: raw.header || {},
    participant: raw.participant,
    groups: raw.groups || {},
    scenarios: raw.scenarios || {},
    pages: [],
    byId: new Map(),
    routes: {}
  }
  journey.research = buildResearchLinks(
    raw.research,
    journey,
    'journey',
    problems
  )

  if (!Array.isArray(raw.pages) || raw.pages.length === 0) {
    problems.push('pages: journey.yaml needs a non-empty list of pages')
  } else {
    raw.pages.forEach((entry, i) => {
      if (!entry || !entry.id) {
        problems.push(`pages[${i}]: needs an 'id'`)
        return
      }
      if (journey.byId.has(entry.id)) {
        problems.push(`pages[${i}]: duplicate id '${entry.id}'`)
        return
      }
      const page = buildPage(entry, journey, problems)
      journey.pages.push(page)
      journey.byId.set(page.id, page)
      journey.routes[upperSnake(page.id)] = page.path
    })
  }

  pageTypes.linkJourney(journey)
  pageTypes.checkJourney(journey, problems)
  validateTargets(journey, problems)
  ;[].concat(journey.scenarios.columns || []).forEach((column, i) => {
    const where = `scenarios.columns[${i}]`
    if (!column || !column.label || !column.key) {
      problems.push(`${where}: needs a 'label' and a sample answer 'key'`)
      return
    }
    for (const id of [].concat(column.pages || [])) {
      if (!journey.byId.has(id)) {
        problems.push(`${where}.pages: unknown page '${id}'`)
      }
    }
  })
  validateChoiceValues(journey, problems)
  if (!options.basePath) {
    validateEmailBackLinks(journey, problems)
  }

  const pagesDir = path.join(dir, 'pages')
  if (fs.existsSync(pagesDir)) {
    for (const name of fs.readdirSync(pagesDir)) {
      if (!name.endsWith('.md')) {
        continue
      }
      const id = name.replace(/\.md$/, '')
      const [base, variant] = id.split('~')
      if (variant !== undefined && !journey.byId.has(base)) {
        console.warn(
          `⚠ journey '${journeyId}': pages/${name} varies a page that is not listed in journey.yaml`
        )
      } else if (variant === undefined && !journey.byId.has(id)) {
        console.warn(
          `⚠ journey '${journeyId}': pages/${name} is not listed in journey.yaml and has no route`
        )
      }
    }
  }

  if (problems.length) {
    throw new Error(
      `Journey '${journeyId}' has ${problems.length} problem(s):\n  - ${problems.join('\n  - ')}`
    )
  }
  return journey
}

function validateEmailBackLinks(journey, problems) {
  const isEmail = (id) => {
    const target = journey.byId.get(id)
    return Boolean(target && target.layout === 'email')
  }
  for (const page of journey.pages) {
    let targets = []
    if (typeof page.back === 'string') {
      targets = [page.back]
    } else if (Array.isArray(page.back)) {
      targets = page.back.map((rule) => rule.goto)
    } else if (
      page.type !== 'confirmation' &&
      page.layout !== 'document' &&
      page.id !== journey.start
    ) {
      const referrer = findReferrer(page, journey)
      targets = referrer ? [referrer.id] : []
    }
    for (const target of targets.filter(isEmail)) {
      problems.push(
        `pages '${page.id}': its Back link goes to the email '${target}', but a user who follows a link in an email has no page to go back to. Set 'back: []' (or name the page of the service they came from)`
      )
    }
  }
}

/**
 * Load (and cache) a journey definition. `options.contentDir` reads the
 * journey from another folder laid out like content/ (a frozen copy)
 * and `options.basePath` mounts it somewhere other than its own path; both
 * are left out for the live journey.
 */
function loadJourney(journeyId, options = {}) {
  const outcome = loadOutcome(journeyId, options)
  if (outcome.error) {
    throw outcome.error
  }
  return outcome.journey
}

function loadOutcome(journeyId, options) {
  const contentDir = options.contentDir || CONTENT_DIR
  const signature = signatureFor(journeyId, contentDir)
  const key = `${contentDir}::${options.basePath || ''}::${journeyId}`
  const cached = cache.get(key)
  if (cached && cached.signature === signature) {
    return cached
  }
  const hookRoutes = cached && (cached.journey || cached).hookRoutes
  let outcome
  try {
    const journey = build(journeyId, { contentDir, basePath: options.basePath })
    Object.assign(journey.routes, hookRoutes || {})
    journey.hookRoutes = hookRoutes
    outcome = { signature, journey }
  } catch (error) {
    const where = contentDir === CONTENT_DIR ? '' : ` in ${contentDir}`
    console.warn(`⚠ journey '${journeyId}' refused${where}:`, error)
    outcome = { signature, error, hookRoutes }
  }
  cache.set(key, outcome)
  return outcome
}

/**
 * The journeys under a content folder that load, skipping any that is
 * refused.
 */
function loadableJourneys(contentDir = CONTENT_DIR) {
  return getJourneyIds(contentDir)
    .map((id) => loadOutcome(id, { contentDir }))
    .filter((outcome) => outcome.journey)
    .map((outcome) => outcome.journey)
}

/**
 * The option labels of every choice answer, across every journey that loads:
 * { planningType: { full: 'Full planning permission', … }, … }.
 */
function answerLabels(contentDir = CONTENT_DIR) {
  const labels = {}
  for (const journey of loadableJourneys(contentDir)) {
    for (const page of journey.pages) {
      if (!CHOICE_TYPES.includes(page.type) || !page.sessionKey) {
        continue
      }
      const forKey = labels[page.sessionKey] || {}
      for (const option of page.content.options) {
        const stored =
          page.store &&
          Object.prototype.hasOwnProperty.call(page.store, option.value)
            ? page.store[option.value]
            : option.value
        forKey[String(stored)] = option.label
      }
      labels[page.sessionKey] = forKey
    }
  }
  return labels
}

/**
 * Ids of every journey directory under content/ that has a journey.yaml.
 */
function getJourneyIds(contentDir = CONTENT_DIR) {
  if (!fs.existsSync(contentDir)) {
    return []
  }
  return fs
    .readdirSync(contentDir, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() &&
        fs.existsSync(path.join(contentDir, entry.name, 'journey.yaml'))
    )
    .map((entry) => entry.name)
}

/**
 * The journey and page an absolute path names, provided that page is one of
 * a mounted journey's pages. This is how a `nav` that points into another
 * journey is checked before it is ever used as a redirect or back link: a
 * path that is not a mounted journey's page resolves to null, so `nav` can
 * never send the user outside the mounted journeys.
 */
function resolveSummaryPath(target, contentDir = CONTENT_DIR) {
  if (typeof target !== 'string' || !target.startsWith('/')) {
    return null
  }
  for (const journey of loadableJourneys(contentDir)) {
    if (!target.startsWith(`${journey.basePath}/`)) {
      continue
    }
    const pageId = target.slice(journey.basePath.length + 1)
    if (journey.byId.has(pageId)) {
      return { journey, page: journey.byId.get(pageId) }
    }
  }
  return resolveFrozenSummaryPath(target)
}

function resolveFrozenSummaryPath(target) {
  const match = /^\/handoffs\/([^/]+)\/([^/]+)\/([^/?#]+)$/.exec(target)
  if (!match || !getJourneyIds().includes(match[1])) {
    return null
  }
  const { loadFrozenJourney } = require('./frozen-copies')
  const [, journeyId, date, pageId] = match
  const { journey } = loadFrozenJourney(journeyId, date, { pageId })
  if (journey && journey.byId.has(pageId)) {
    return { journey, page: journey.byId.get(pageId) }
  }
  return null
}

function getRouteConstants(journeyId) {
  const journey = loadJourney(journeyId)
  const ROUTES = { BASE: journey.basePath, ...journey.routes }
  const TEMPLATES = {}
  for (const page of journey.pages) {
    TEMPLATES[upperSnake(page.id)] = page.template
  }
  return { BASE_PATH: journey.basePath, ROUTES, TEMPLATES }
}

module.exports = {
  CONTENT_DIR,
  SHARED_DIR,
  SHARED_PAGES_DIR,
  TYPES,
  QUESTION_TYPES,
  LAYOUTS,
  SUMMARY_TARGET,
  isQuestionType,
  hasCheckAnswersCheckboxes,
  camelCase,
  upperSnake,
  parseMarkdownFile,
  loadJourney,
  getJourneyIds,
  loadableJourneys,
  resolveSummaryPath,
  getRouteConstants,
  validateChoiceValues,
  answerLabels
}
