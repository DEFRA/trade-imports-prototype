const { annotate } = require('./steps')

const DATE_PART = /^(.+?)[-_.]?(day|month|year)$/i
const SLASHED_DATE = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

const isObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

const datePartsOf = (value, today) => {
  const dayMs = 24 * 60 * 60 * 1000
  if (isObject(value) && value.daysFromToday !== undefined) {
    const date = new Date(today.getTime() + Number(value.daysFromToday) * dayMs)
    return {
      day: String(date.getUTCDate()),
      month: String(date.getUTCMonth() + 1),
      year: String(date.getUTCFullYear())
    }
  }
  if (isObject(value) && value.day !== undefined) {
    return {
      day: String(value.day),
      month: String(value.month),
      year: String(value.year)
    }
  }
  const slashed = typeof value === 'string' && SLASHED_DATE.exec(value)
  if (slashed) {
    return { day: slashed[1], month: slashed[2], year: slashed[3] }
  }
  const iso = typeof value === 'string' && ISO_DATE.exec(value)
  return iso
    ? {
        day: String(Number(iso[3])),
        month: String(Number(iso[2])),
        year: iso[1]
      }
    : undefined
}

const camelCaseOf = (name) =>
  name.replace(/-([a-z0-9])/g, (_dash, letter) => letter.toUpperCase())

const answerNamed = (answers, name) => {
  const camelName = camelCaseOf(name)
  if (camelName !== name) {
    const camelAnswer = answerNamed(answers, camelName)
    if (camelAnswer !== undefined) {
      return camelAnswer
    }
  }
  if (Object.hasOwn(answers, name)) {
    return answers[name]
  }
  const path = name
    .replaceAll(']', '')
    .split(/[.[]/)
    .filter((part) => part !== '')
  const walked = path.reduce(
    (value, part) => (isObject(value) ? value[part] : undefined),
    answers
  )
  if (walked !== undefined) {
    return walked
  }
  return Object.values(answers).find(
    (value) => isObject(value) && Object.hasOwn(value, name)
  )?.[name]
}

const lookupAnswer = (
  answers,
  name,
  { today = new Date(), isDateControl = false } = {}
) => {
  const part = DATE_PART.exec(name)
  if (part) {
    const parts = datePartsOf(answerNamed(answers, part[1]), today)
    if (parts) {
      return parts[part[2].toLowerCase()]
    }
  }
  const answer = answerNamed(answers, name)
  const parts = datePartsOf(answer, today)
  const alreadySlashed = typeof answer === 'string' && SLASHED_DATE.test(answer)
  const isoInTextControl =
    typeof answer === 'string' && ISO_DATE.test(answer) && !isDateControl
  return parts && !alreadySlashed && !isoInTextControl
    ? `${parts.day}/${parts.month}/${parts.year}`
    : answer
}

const controlsOf = (form) =>
  form.locator('input, select, textarea').evaluateAll((elements) =>
    elements.map((element) => ({
      tag: element.tagName.toLowerCase(),
      type: element.type,
      name: element.name,
      id: element.id,
      controlledListId: element.getAttribute('aria-controls') ?? '',
      value: element.value,
      checked: element.checked === true,
      isDateControl: element.classList.contains('moj-js-datepicker-input'),
      disabled: element.disabled,
      options:
        element.tagName === 'SELECT'
          ? [...element.options].map((option) => option.value)
          : []
    }))
  )

const isTypeAhead = (control) =>
  control.type === 'search' && control.controlledListId !== ''

const groupsOf = (controls) => {
  const notAnswered = ['hidden', 'submit', 'button', 'image', 'reset']
  const groups = new Map()
  for (const control of controls) {
    if (
      control.name === '' ||
      control.disabled ||
      isTypeAhead(control) ||
      notAnswered.includes(control.type)
    ) {
      continue
    }
    const key = `${control.tag}:${control.name}`
    groups.set(key, [...(groups.get(key) ?? []), control])
  }
  return [...groups.values()]
}

const locatorsOf = (form, [first]) =>
  form.locator(
    first.tag === 'input'
      ? `input[name="${first.name}"]:not([type="hidden"])`
      : `${first.tag}[name="${first.name}"]`
  )

const answerRadios = async (walk, locators, group, wanted) => {
  const index = group.findIndex((control) => control.value === wanted)
  if (index >= 0) {
    await walk.pace.choose(locators.nth(index))
    return []
  }
  if (group.some((control) => control.checked)) {
    return []
  }
  await walk.pace.choose(locators.first())
  return [`${group[0].name}: no answer given, so the first option was chosen`]
}

const answerCheckboxes = async (walk, locators, group, wanted) => {
  const answers = [].concat(wanted ?? []).map(String)
  for (const [index, control] of group.entries()) {
    if (answers.includes(control.value) && !control.checked) {
      await walk.pace.choose(locators.nth(index))
    }
  }
  const unanswered = answers.length === 0
  if (unanswered && group.length === 1 && !group[0].checked) {
    await walk.pace.choose(locators.first())
    return [`${group[0].name}: no answer given, so the box was ticked`]
  }
  return []
}

const answerSelect = async (locators, group, wanted) => {
  if (wanted !== undefined) {
    await locators.first().selectOption(String(wanted), { force: true })
    return []
  }
  const first = group[0].options.find((value) => value !== '')
  if (group[0].value === '' && first !== undefined) {
    await locators.first().selectOption(first, { force: true })
    return [`${group[0].name}: no answer given, so the first option was chosen`]
  }
  return []
}

const answerFile = async (locators, wanted) => {
  const mimeTypes = {
    pdf: 'application/pdf',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png'
  }
  const name = wanted === undefined ? 'walkthrough.pdf' : String(wanted)
  const extension = name.split('.').pop().toLowerCase()
  await locators.first().setInputFiles({
    name,
    mimeType: mimeTypes[extension] ?? mimeTypes.pdf,
    buffer: Buffer.from('walkthrough')
  })
}

const answerText = async (walk, locators, wanted) => {
  if (wanted === undefined || wanted === '') {
    return []
  }
  await walk.pace.type(locators.first(), String(wanted))
  return []
}

const answerGroup = async (walk, form, group, answers) => {
  const [{ type, tag, name }] = group
  const locators = locatorsOf(form, group)
  const wanted = lookupAnswer(answers, name, {
    isDateControl: group.some((control) => control.isDateControl)
  })
  if (type === 'radio') {
    return answerRadios(walk, locators, group, String(wanted))
  }
  if (type === 'checkbox') {
    return answerCheckboxes(walk, locators, group, wanted)
  }
  if (tag === 'select') {
    return answerSelect(locators, group, wanted)
  }
  if (type === 'file') {
    await answerFile(locators, wanted)
    return []
  }
  return answerText(walk, locators, wanted)
}

const typeAheadAnswersOf = (answers, { name, id }) =>
  []
    .concat(
      [name, id]
        .filter((key) => key !== '')
        .map((key) => lookupAnswer(answers, key))
        .find((answer) => answer !== undefined) ?? []
    )
    .map(String)
    .filter((answer) => answer !== '')

const searchLabelOf = (typeAhead) => typeAhead.name || typeAhead.id

const chooseMatchingOption = async (walk, results, typeAhead, answer) => {
  const option = results
    .locator('li')
    .filter({ hasText: answer })
    .locator('button, input[type="checkbox"]')
    .first()
  if ((await option.count()) === 0) {
    annotate(
      walk,
      'Noted',
      `${searchLabelOf(typeAhead)}: no option contained "${answer}", so nothing was chosen`
    )
    return
  }
  const isButton =
    (await option.evaluate((element) => element.type)) === 'button'
  await walk.pace.choose(option, { click: isButton })
}

const resultsShown = async (results) => {
  const resultsShownWithinMs = 2000
  try {
    await results.waitFor({ state: 'visible', timeout: resultsShownWithinMs })
    return true
  } catch (err) {
    if (err.name === 'TimeoutError') {
      return false
    }
    throw err
  }
}

const answerTypeAhead = async (walk, typeAhead, answers) => {
  const search = walk.page.locator(
    `input[aria-controls="${typeAhead.controlledListId}"]`
  )
  const results = walk.page.locator(`[id="${typeAhead.controlledListId}"]`)
  for (const answer of typeAheadAnswersOf(answers, typeAhead)) {
    await walk.pace.type(search, answer)
    if (await resultsShown(results)) {
      await chooseMatchingOption(walk, results, typeAhead, answer)
      if (await results.isVisible()) {
        await search.press('Escape')
      }
    } else {
      annotate(
        walk,
        'Noted',
        `${searchLabelOf(typeAhead)}: no results were shown for "${answer}", so nothing was chosen`
      )
    }
  }
}

const answerForm = async (walk, answers) => {
  const form = walk.page.locator('#main-content form[method="post"]').first()
  if ((await form.count()) === 0) {
    return []
  }
  const controls = await controlsOf(form)
  const notes = []
  for (const group of groupsOf(controls)) {
    notes.push(...(await answerGroup(walk, form, group, answers)))
  }
  for (const typeAhead of controls.filter(isTypeAhead)) {
    await answerTypeAhead(walk, typeAhead, answers)
  }
  return notes
}

const primaryButton = async (page) => {
  const buttons = page.locator(
    [
      '#main-content form[method="post"] button:not([type="button"]):not([aria-hidden="true"]):not(.govuk-button--secondary):not(.govuk-button--warning)',
      '#main-content form[method="post"] input[type="submit"]',
      '#main-content a.govuk-button:not(.govuk-button--secondary)'
    ].join(', ')
  )
  if ((await buttons.count()) === 0) {
    return null
  }
  const continuing = buttons.filter({ hasText: /continue/i })
  return (await continuing.count()) > 0 ? continuing.first() : buttons.first()
}

const buttonToPress = async (page, { pressButtonText } = {}) => {
  if (pressButtonText) {
    const offered = page
      .locator('#main-content form[method="post"] button:not([type="button"])')
      .filter({ hasText: pressButtonText })
    if ((await offered.count()) > 0) {
      return offered.first()
    }
  }
  return primaryButton(page)
}

const missingTextFor = ({ type, name }) => {
  const missingText = {
    number: '1',
    email: 'example@example.com',
    tel: '01234 567890',
    default: 'Example'
  }
  const missingDateParts = { day: '1', month: '1', year: '2026' }
  const part = DATE_PART.exec(name)
  if (part) {
    return missingDateParts[part[2].toLowerCase()]
  }
  return /date/i.test(name)
    ? '1/1/2026'
    : (missingText[type] ?? missingText.default)
}

const fillMissingText = async (walk) => {
  const textTypes = [
    'text',
    'number',
    'email',
    'tel',
    'search',
    'url',
    'password'
  ]
  const form = walk.page.locator('#main-content form[method="post"]').first()
  const notes = []
  for (const group of groupsOf(await controlsOf(form))) {
    const [{ tag, type, name, value }] = group
    if (type === 'file') {
      await answerFile(locatorsOf(form, group), undefined)
      notes.push(`${name}: no answer given, so an example file was attached`)
      continue
    }
    const isText =
      tag === 'textarea' || (tag === 'input' && textTypes.includes(type))
    if (isText && value === '') {
      const typed = missingTextFor({ type, name })
      await walk.pace.type(locatorsOf(form, group).first(), typed)
      notes.push(`${name}: no answer given, so "${typed}" was typed`)
    }
  }
  return notes
}

module.exports = {
  lookupAnswer,
  answerForm,
  buttonToPress,
  fillMissingText,
  primaryButton
}
