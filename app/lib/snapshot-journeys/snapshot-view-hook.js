const { createRenderer } = require('../journey-engine/markdown')
const { answerLabels } = require('../journey-engine/loader')
const { statusOf } = require('../journey-engine/page-types/task-list')
const {
  journeyListBackedFields,
  journeyStatusCellKeys,
  pageStatusCells
} = require('../journey-engine/snapshot-record')
const { isSet } = require('../journey-engine/expressions')
const { listLabelOf } = require('./snapshot-data')

const renderer = createRenderer({ labels: answerLabels })

const showsSnapshotView = ({ req, sample }) =>
  req.method === 'GET' && sample.sampleView !== undefined

const questionPagesOf = (journey) =>
  journey.pages.filter((page) => page.field && page.sessionKey)

const shownAnswerOf = ({ page, data }) =>
  renderer.interpolate(
    page.type === 'date'
      ? `{{ ${page.sessionKey} | date }}`
      : `{{ ${page.sessionKey} }}`,
    data,
    { escape: false }
  )

const shownAnswersOf = ({ questionPages, data }) =>
  Object.fromEntries(
    questionPages.map((page) => [
      page.sessionKey,
      shownAnswerOf({ page, data })
    ])
  )

const shownListBackedAnswerOf = ({
  field,
  journeyId,
  pageId,
  data,
  snapshotsDir
}) => {
  const value = data[field.field]
  if (!isSet(value)) {
    return ''
  }
  const label = listLabelOf({
    journeyId,
    listName: field.list,
    valueProperty: field.valueProperty,
    labelProperty: field.labelProperty,
    value,
    snapshotsDir
  })
  if (label === undefined) {
    console.warn(
      `Snapshot list-backed answer is not in its list: journey ${journeyId} page ${pageId} field ${field.field} value ${value}`
    )
  }
  return label ?? value
}

const listBackedAnswersOf = ({
  fields,
  journeyId,
  pageId,
  data,
  snapshotsDir
}) =>
  Object.fromEntries(
    fields.map((field) => [
      field.answerKey,
      shownListBackedAnswerOf({ field, journeyId, pageId, data, snapshotsDir })
    ])
  )

const hasAnyAnswer = ({ keys, data }) => keys.some((key) => isSet(data[key]))

const statusWordOf = ({ cell, state, page, journeyId }) => {
  const where = `journey ${journeyId} page ${page.id} cell ${cell.name}`
  if (!cell.states[state]) {
    console.warn(
      `Snapshot status cell has no word for state: ${where} state ${state}`
    )
  }
  const { textName, classes } =
    cell.states[state] ?? cell.states[cell.sampleState]
  const text = page.content.text[textName]
  if (text === undefined) {
    console.warn(
      `Snapshot status cell names a text entry the page file lacks: ${where} text ${textName}`
    )
  }
  return { text, classes }
}

const statusesOf = ({ cells, page, data, showsSample, journeyId }) =>
  Object.fromEntries(
    cells.map((cell) => [
      cell.name,
      statusWordOf({
        cell,
        page,
        journeyId,
        state: showsSample ? cell.sampleState : statusOf(cell, data)
      })
    ])
  )

const createContextHook = (snapshotsDir) =>
  function context(ctx) {
    if (!showsSnapshotView(ctx)) {
      return
    }
    const { journey, page } = ctx
    const questionPages = questionPagesOf(journey)
    const cells = pageStatusCells(journey.id, page.id, snapshotsDir)
    const inPreview = Boolean(ctx.preview || ctx.inPreview)
    const listBackedFields = journeyListBackedFields(journey.id, snapshotsDir)
    const hasGivenAnswer = hasAnyAnswer({
      keys: [
        ...questionPages.map(({ sessionKey }) => sessionKey),
        ...listBackedFields.map(({ field }) => field),
        ...journeyStatusCellKeys(journey.id, snapshotsDir)
      ],
      data: ctx.data
    })
    const showsSample = inPreview || !hasGivenAnswer
    const answerData = inPreview || hasGivenAnswer ? ctx.data : ctx.sample
    ctx.data = {
      ...ctx.data,
      snapshotView: {
        ...ctx.sample.sampleView,
        answers: {
          ...shownAnswersOf({ questionPages, data: answerData }),
          ...listBackedAnswersOf({
            fields: listBackedFields,
            journeyId: journey.id,
            pageId: page.id,
            data: answerData,
            snapshotsDir
          })
        },
        statuses: statusesOf({
          cells,
          page,
          data: ctx.data,
          showsSample,
          journeyId: journey.id
        })
      }
    }
  }

module.exports = { context: createContextHook(), createContextHook }
