const PACES = Object.freeze({
  human: Object.freeze({
    readMsPerWord: 60,
    readBaseMs: 1500,
    read: Object.freeze({ min: 2000, max: 6000 }),
    readFinal: Object.freeze({ min: 4000, max: 8000 }),
    readErrors: Object.freeze({ min: 2500, max: 5000 }),
    scrollSettleMs: 400,
    cursorSteps: 15,
    highlightMs: 350,
    keyDelayMs: 70,
    maxTypingMs: 2500,
    afterChoiceMs: 400,
    beforePressMs: 500,
    showCursor: true
  }),
  fast: Object.freeze({
    readMsPerWord: 0,
    readBaseMs: 0,
    read: Object.freeze({ min: 0, max: 0 }),
    readFinal: Object.freeze({ min: 0, max: 0 }),
    readErrors: Object.freeze({ min: 0, max: 0 }),
    scrollSettleMs: 0,
    cursorSteps: 0,
    highlightMs: 0,
    keyDelayMs: 0,
    maxTypingMs: 0,
    afterChoiceMs: 0,
    beforePressMs: 0,
    showCursor: false
  })
})

const BOUNDS_KEY = Object.freeze({
  page: 'read',
  final: 'readFinal',
  errors: 'readErrors'
})

const clamp = (value, { min, max }) => Math.min(Math.max(value, min), max)

const readingTimeMs = (words, pace, role = 'page') =>
  clamp(
    pace.readBaseMs + Number(words) * pace.readMsPerWord,
    pace[BOUNDS_KEY[role] ?? BOUNDS_KEY.page]
  )

const keyDelayFor = (value, pace) => {
  const length = Math.max(String(value).length, 1)
  return Math.min(pace.keyDelayMs, Math.floor(pace.maxTypingMs / length))
}

const paceFromEnv = (value) => {
  if (value === undefined || value === null || value === '') {
    return { name: 'human', warning: null }
  }
  if (Object.hasOwn(PACES, value)) {
    return { name: value, warning: null }
  }
  return {
    name: 'human',
    warning: `WALKTHROUGH_PACE was "${value}", which is neither "human" nor "fast". Using human pacing.`
  }
}

module.exports = { PACES, readingTimeMs, keyDelayFor, paceFromEnv }
