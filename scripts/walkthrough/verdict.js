const WALKED = new Set(['expected', 'flaky'])
const ANSI = /\u001b\[[0-9;]*m/g

const firstLine = (message) =>
  String(message ?? '')
    .replace(ANSI, '')
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line !== '') ?? ''

const specsOf = (suites, parentTitle = null) =>
  (suites ?? []).flatMap((suite) => [
    ...(suite.specs ?? []).map((spec) => ({
      ...spec,
      suiteTitle: suite.title ?? parentTitle
    })),
    ...specsOf(suite.suites, suite.title)
  ])

const annotationsOf = (test, result) => {
  const seen = new Set()
  return [...(test.annotations ?? []), ...(result?.annotations ?? [])].filter(
    (annotation) => {
      const key = `${annotation.type}\u0000${annotation.description}`
      if (seen.has(key)) {
        return false
      }
      seen.add(key)
      return true
    }
  )
}

const annotatedResultOf = (spec) => {
  const test = spec.tests?.[0] ?? {}
  const result = (test.results ?? []).at(-1)
  return { test, result, annotations: annotationsOf(test, result) }
}

const descriptionsOf = (annotations, type) =>
  annotations
    .filter((annotation) => annotation.type === type)
    .map((annotation) => annotation.description)

const splitOnBar = (description) => {
  const [first, ...rest] = description.split(' | ')
  return [first, rest.join(' | ')]
}

const outcomeOf = (test, result, annotations) => {
  if (test.status === 'skipped') {
    return { outcome: 'skipped' }
  }
  const [capped] = descriptionsOf(annotations, 'Walked, capped')
  if (WALKED.has(test.status)) {
    if (capped) {
      const [page, cap] = splitOnBar(capped)
      return { outcome: 'capped', page, cap: Number(cap) }
    }
    return { outcome: 'walked' }
  }
  const [failed] = descriptionsOf(annotations, 'Failed')
  const [cause, detail] = failed
    ? splitOnBar(failed)
    : [
        'other',
        firstLine(result?.errors?.[0]?.message ?? result?.error?.message)
      ]
  return { outcome: 'failed', cause, detail }
}

const storyOf = (spec) => {
  const { test, result, annotations } = annotatedResultOf(spec)
  const [headline] = descriptionsOf(annotations, 'Headline')
  return {
    name: spec.title,
    slug: descriptionsOf(annotations, 'Slug')[0] ?? spec.title,
    journeyId: descriptionsOf(annotations, 'Journey')[0] ?? spec.suiteTitle,
    kind: descriptionsOf(annotations, 'Kind')[0] ?? 'unknown',
    featured: descriptionsOf(annotations, 'Featured').length > 0,
    headline: headline ?? null,
    notes: descriptionsOf(annotations, 'Noted'),
    answeredByDefault: descriptionsOf(annotations, 'Answered by default'),
    pins: descriptionsOf(annotations, 'Pins')[0] ?? null,
    reachedAddedPages: descriptionsOf(annotations, 'Reached added page'),
    unreachedAddedPages: descriptionsOf(annotations, 'Added page not reached'),
    pagesReached: Number(descriptionsOf(annotations, 'Pages reached')[0] ?? 0),
    durationMs: result?.duration ?? 0,
    ...outcomeOf(test, result, annotations)
  }
}

const walkthroughJourneys = (report) => {
  const journeys = new Map()
  for (const spec of specsOf(report?.suites)) {
    const story = storyOf(spec)
    if (!journeys.has(story.journeyId)) {
      journeys.set(story.journeyId, {
        id: story.journeyId,
        title: spec.suiteTitle ?? story.journeyId,
        stories: []
      })
    }
    journeys.get(story.journeyId).stories.push(story)
  }
  return [...journeys.values()]
}

const crash = (reason) => ({ crashed: true, reason, journeys: [] })

const readVerdict = (report, { expectedJourneys = [] } = {}) => {
  if (!report) {
    return crash(
      'The walkthroughs did not run: Playwright wrote no report. Look at the output above for why.'
    )
  }
  const errors = report.errors ?? []
  if (errors.length > 0) {
    return crash(
      `The walkthroughs could not run: ${firstLine(errors[0].message)}`
    )
  }
  const journeys = walkthroughJourneys(report)
  if (journeys.length === 0 && expectedJourneys.length > 0) {
    return crash(
      `No walkthrough ran, although there were journeys to walk (${expectedJourneys.join(', ')}).`
    )
  }
  return { crashed: false, reason: null, journeys }
}

const FAILED_BECAUSE = {
  refused: 'a page refused its answers',
  unreachable: 'a page could not be reached',
  unreadable: 'its source could not be read'
}

const failedSentence = (story) =>
  `'${story.name}' failed because ${FAILED_BECAUSE[story.cause] ?? 'something went wrong'}: ${story.detail}`

const cappedSentence = (story) =>
  `'${story.name}' reached the page cap of ${story.cap} at '${story.page}'. Every page it reached took its answers.`

const storiesWith = (verdict, outcome) =>
  verdict.journeys.flatMap((journey) =>
    journey.stories
      .filter((story) => story.outcome === outcome)
      .map((story) => ({ journey, story }))
  )

const summaryLines = (verdict) => {
  if (verdict.crashed) {
    return [verdict.reason]
  }
  if (verdict.journeys.length === 0) {
    return ['There was nothing to walk through.']
  }
  return verdict.journeys.flatMap((journey) => {
    const counted = journey.stories.filter(
      (story) => story.outcome !== 'skipped'
    )
    const walked = counted.filter((story) => story.outcome !== 'failed')
    return [
      `${journey.title}: ${walked.length} of ${counted.length} stories walked.`,
      ...journey.stories
        .filter((story) => story.outcome === 'failed')
        .map((story) => `  ${failedSentence(story)}`),
      ...journey.stories
        .filter((story) => story.outcome === 'capped')
        .map((story) => `  ${cappedSentence(story)}`),
      ...journey.stories
        .filter((story) => story.pins)
        .map((story) => `  '${story.name}': ${story.pins}`)
    ]
  })
}

const exitCodeOf = (verdict) => (verdict.crashed ? 1 : 0)

module.exports = {
  specsOf,
  annotatedResultOf,
  descriptionsOf,
  readVerdict,
  summaryLines,
  failedSentence,
  cappedSentence,
  storiesWith,
  exitCodeOf
}
