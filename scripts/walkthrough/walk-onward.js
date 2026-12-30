const { answerForm, buttonToPress, fillMissingText } = require('./answer-form')
const { WalkFailure, annotate, pageStep, press } = require('./steps')

const ANSWERED_BY_DEFAULT = 'Answered by default'

const annotateAll = (walk, notes) => {
  for (const note of notes) {
    annotate(walk, ANSWERED_BY_DEFAULT, note)
  }
}

const pressAgainWithMissingText = async (walk, button, refusal) => {
  const notes = await fillMissingText(walk)
  if (notes.length === 0) {
    throw refusal
  }
  annotateAll(walk, notes)
  await press(walk, button)
}

const answerAndPress = async (walk, button, answers) => {
  annotateAll(walk, await answerForm(walk, answers))
  try {
    await press(walk, button)
  } catch (error) {
    if (!(error instanceof WalkFailure) || error.kind !== 'refused') {
      throw error
    }
    await pressAgainWithMissingText(walk, button, error)
  }
}

const walkOnward = async (
  walk,
  {
    answersFor,
    stopAt = () => false,
    stopBefore = () => false,
    onArrive = () => {},
    step = pageStep,
    pressButtonText
  }
) => {
  const seen = new Set()
  for (;;) {
    const here = new URL(walk.page.url())
    if (stopBefore(here)) {
      return
    }
    const address = `${here.pathname}${here.search}`
    if (seen.has(address)) {
      annotate(
        walk,
        'Loop',
        `${here.pathname} was reached again, so the walk ends there`
      )
      return
    }
    seen.add(address)
    onArrive(here)
    const button = await buttonToPress(walk.page, {
      pressButtonText
    })
    const last = button === null || stopAt(here)
    await step(walk, {
      role: last ? 'final' : 'page',
      action: last
        ? undefined
        : () => answerAndPress(walk, button, answersFor(here))
    })
    if (last) {
      return
    }
  }
}

module.exports = { walkOnward }
