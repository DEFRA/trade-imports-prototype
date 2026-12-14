const { fetchViewModel } = require('./real-frontend-request')
const { ownPagesOf, overlaysDirOf } = require('./overlay-pages')
const { ledgerPageOf } = require('./ledger-page')
const { readOverlay } = require('./manifest')
const { readRegistry } = require('./registry')

const VIEW_MODEL = 'view-model'
const ANSWERS_MIRROR = 'answers-mirror'

const isResearchMode = (overlay) =>
  readOverlay(readRegistry(), overlaysDirOf(overlay), overlay.id)
    .researchMode === true

const pathOf = (href) => String(href ?? '').split(/[?#]/)[0]

const plainTextOf = (value) =>
  String(value?.text ?? value?.html ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const listedPlaceholdersOf = (overlay) => {
  const listed = ledgerPageOf(overlay).answeredByPrototype
  return ownPagesOf(overlay).taken.flatMap((taken) =>
    Object.entries(taken.placeholders)
      .filter(([name]) =>
        listed.some(
          (entry) => entry.page === taken.id && entry.fields?.includes(name)
        )
      )
      .map(([name, value]) => ({
        field: name,
        slug: taken.slug,
        value: plainTextOf({ text: value })
      }))
  )
}

const placeholderOfRow = (placeholders, row) =>
  placeholders.find(
    ({ slug, value }) =>
      plainTextOf(row.value) === value &&
      (row.actions?.items ?? []).some(({ href }) =>
        pathOf(href).endsWith(`/${slug}`)
      )
  )

const isPlaceholderRow = (placeholders) => (row) =>
  placeholderOfRow(placeholders, row) !== undefined

const partitionPlaceholderRows = (rows, placeholders) => {
  const isPlaceholder = isPlaceholderRow(placeholders)
  return {
    kept: rows.filter((row) => !isPlaceholder(row)),
    hidden: rows
      .filter(isPlaceholder)
      .map((row) => placeholderOfRow(placeholders, row).field)
  }
}

const withoutPlaceholderRows = ({ summaryLists, placeholders }) => {
  const partitions = summaryLists.map((list) =>
    partitionPlaceholderRows(list.rows, placeholders)
  )
  return {
    summaryLists: summaryLists.map((list, index) => ({
      ...list,
      rows: partitions[index].kept
    })),
    hidden: partitions.flatMap(({ hidden }) => hidden)
  }
}

const listOf = ({ title, heading, rows }) => ({
  title: title ?? heading,
  rows: rows ?? []
})

const cardListsOf = (card) => [
  listOf(card),
  ...(card.speciesBlocks ?? []).map(listOf),
  ...(card.groups ?? []).map(listOf)
]

const importReferenceListsOf = (viewModel) =>
  viewModel?.viewHeader?.importReferences
    ? [listOf(viewModel.viewHeader.importReferences)]
    : []

const summaryListsOf = (viewModel) => [
  ...importReferenceListsOf(viewModel),
  ...(viewModel?.sections ?? [])
    .flatMap((section) => section.cards ?? [])
    .flatMap(cardListsOf)
]

const labelsOf = (overlay) => {
  const { taken, added } = ownPagesOf(overlay)
  const pages = [...taken, ...added].map(({ page }) => page)
  return Object.fromEntries(
    pages.flatMap((page) =>
      page.type === 'form'
        ? page.content.fields.map(({ name, label }) => [name, label])
        : [[page.field, page.content.heading]]
    )
  )
}

const answerRowsOf = ({ overlay, answers }) => {
  const labels = labelsOf(overlay)
  return Object.entries(answers).map(([name, value]) => ({
    key: { text: labels[name] ?? name },
    value: { text: [].concat(value).join(', ') }
  }))
}

const readViewModel = async ({ overlay, path, cookie }) => {
  try {
    const viewModel = await fetchViewModel(overlay, path, cookie)
    return viewModel ? { viewModel } : {}
  } catch (error) {
    return { error }
  }
}

const answersOf = (entry) => ({ ...entry.mirror, ...entry.answers })

const answersByJourneyOf = (req, overlay) =>
  Object.fromEntries(
    Object.entries(req.session.overlayAnswers?.[overlay.id] ?? {}).map(
      ([journeyId, entry]) => [journeyId, answersOf(entry)]
    )
  )

const hideResearchPlaceholders = ({ overlay, route, summaryLists }) => {
  if (!isResearchMode(overlay)) {
    return summaryLists
  }
  const outcome = withoutPlaceholderRows({
    summaryLists,
    placeholders: listedPlaceholdersOf(overlay)
  })
  if (outcome.hidden.length > 0) {
    console.log(
      `Overlay ${overlay.id}, page ${route.page.id}, notification ${route.journeyId}: research mode hid the placeholder rows for ${outcome.hidden.join(', ')}`
    )
  }
  return outcome.summaryLists
}

/**
 * What a taken live-data page's template receives as `liveData`: the real
 * page's view context (when the pinned frontend gives one), every summary
 * list in it, the participant's answers by field name (by journey id for the
 * dashboard, which has no notification), and summary rows for the answers
 * the real rows cannot show. At a pin whose frontend gives no view model, the
 * answers mirror serves instead and its answers become those rows.
 */
const liveDataOf = async ({ req, overlay, route, entry, path }) => {
  const { viewModel, error } = await readViewModel({
    overlay,
    path,
    cookie: req.headers.cookie
  })
  if (!viewModel) {
    const reason = error ? 'unreadable' : 'absent'
    console.warn(
      `Overlay ${overlay.id}, pin ${overlay.pin}, page ${route.page.id}, notification ${route.journeyId}: the view model is ${reason}, so the answers mirror serves`,
      ...(error ? [error] : [])
    )
  }
  const answers = answersOf(entry)
  return {
    source: viewModel ? VIEW_MODEL : ANSWERS_MIRROR,
    viewModel,
    summaryLists: hideResearchPlaceholders({
      overlay,
      route,
      summaryLists: summaryListsOf(viewModel)
    }),
    answers,
    answersByJourney: route.journeyId
      ? undefined
      : answersByJourneyOf(req, overlay),
    answerRows: answerRowsOf({
      overlay,
      answers: viewModel ? entry.answers : answers
    })
  }
}

module.exports = { liveDataOf, VIEW_MODEL, ANSWERS_MIRROR }
