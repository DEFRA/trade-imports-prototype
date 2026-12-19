const fs = require('fs')
const path = require('path')
const {
  RESULT_FILE_NAME,
  pageStatusOf,
  readConversionRecord
} = require('../../app/lib/heroku/conversion-check')
const { comparePages } = require('./compare-pages')
const { SIDES, parseCaptureName } = require('./steps')
const {
  annotatedResultOf,
  descriptionsOf,
  readVerdict,
  specsOf
} = require('./verdict')

const capturesOf = (attachments, side) => {
  const steps = new Map()
  for (const attachment of attachments) {
    const name = parseCaptureName(attachment.name)
    if (name?.side !== side || !attachment.path) {
      continue
    }
    const { number, kind, pathname } = name
    const capture = steps.get(Number(number)) ?? { path: pathname }
    capture[kind] =
      kind === 'text'
        ? fs.readFileSync(attachment.path, 'utf8')
        : fs.readFileSync(attachment.path)
    steps.set(Number(number), capture)
  }
  return [...steps.entries()]
    .sort(([first], [second]) => first - second)
    .map(([, capture]) => capture)
}

const storyOf = (spec) => {
  const { result, annotations } = annotatedResultOf(spec)
  const [pairId] = descriptionsOf(annotations, 'Journey')
  const [storySlug] = descriptionsOf(annotations, 'Slug')
  const [walk] = descriptionsOf(annotations, 'Walk')
  const [postcode] = descriptionsOf(annotations, 'Postcode')
  const attachments = result?.attachments ?? []
  return {
    name: spec.title,
    pairId,
    storySlug,
    walk,
    postcode: postcode || null,
    pages: comparePages({
      lifted: capturesOf(attachments, 'lifted'),
      converted: capturesOf(attachments, 'converted')
    }),
    sideFailures: SIDES.flatMap((side) =>
      descriptionsOf(annotations, `${side} Failed`).map((detail) => ({
        side,
        detail
      }))
    )
  }
}

const pageAndPicturesOf = (story, comparedPage) => {
  const { pictures, ...page } = comparedPage
  return {
    page: {
      ...page,
      pairId: story.pairId,
      walk: story.walk,
      postcode: story.postcode,
      pageId: `${story.storySlug}-step-${page.step}`
    },
    pictures
  }
}

const writePictures = ({ resultDir, page, pictures }) => {
  if (!pictures) {
    return null
  }
  const folder = path.join(resultDir, page.pairId)
  fs.mkdirSync(folder, { recursive: true })
  return Object.fromEntries(
    [...SIDES, 'difference'].map((side) => {
      const fileName = `${page.pageId}-${side}.png`
      fs.writeFileSync(path.join(folder, fileName), pictures[side])
      return [side, fileName]
    })
  )
}

const storySideFailuresOf = (stories) =>
  stories.flatMap((story) =>
    story.sideFailures.map(({ side, detail }) => ({ story, side, detail }))
  )

const sideFailuresOf = (stories) =>
  storySideFailuresOf(stories).map(({ story, side, detail }) => ({
    pair: story.pairId,
    walk: story.walk,
    postcode: story.postcode,
    side,
    detail
  }))

const writeResult = ({ resultDir, stories, ranAt }) => {
  fs.rmSync(resultDir, { recursive: true, force: true })
  fs.mkdirSync(resultDir, { recursive: true })
  const pages = stories
    .flatMap((story) =>
      story.pages.map((compared) => pageAndPicturesOf(story, compared))
    )
    .map(({ page, pictures }) => ({
      ...page,
      ...(pictures && {
        pictures: writePictures({ resultDir, page, pictures })
      })
    }))
  fs.writeFileSync(
    path.join(resultDir, RESULT_FILE_NAME),
    JSON.stringify(
      { ranAt, pages, sideFailures: sideFailuresOf(stories) },
      null,
      2
    )
  )
  return pages
}

const countsOf = (pages, decisions) => {
  const counts = {
    passed: 0,
    accepted: 0,
    sentBack: 0,
    undecided: 0,
    missing: 0
  }
  for (const page of pages) {
    counts[pageStatusOf(page, decisions)] += 1
  }
  return counts
}

const summaryLineOf = (pairId, counts, sideFailureCount) =>
  `${pairId}: ${counts.passed} passed, ${counts.accepted} accepted, ${counts.sentBack} sent back, ${counts.undecided} undecided, ${counts.missing} missing, ${sideFailureCount} sides failed.`

const finishComparison = ({
  report,
  recordFile,
  resultDir,
  ranAt = new Date().toISOString()
}) => {
  const verdict = readVerdict(report)
  if (verdict.crashed) {
    console.error(verdict.reason)
    return 1
  }
  const { decisions } = readConversionRecord(recordFile)
  const stories = specsOf(report.suites).map(storyOf)
  const pages = writeResult({ resultDir, stories, ranAt })
  const pairIds = [...new Set(stories.map((story) => story.pairId))]
  let allGood = true
  for (const pairId of pairIds) {
    const counts = countsOf(
      pages.filter((page) => page.pairId === pairId),
      decisions
    )
    const failures = storySideFailuresOf(
      stories.filter((story) => story.pairId === pairId)
    ).map(
      ({ story, side, detail }) =>
        `  ${story.name}: the ${side} side failed: ${detail}`
    )
    console.info(
      [summaryLineOf(pairId, counts, failures.length), ...failures].join('\n')
    )
    allGood =
      allGood &&
      failures.length === 0 &&
      counts.sentBack + counts.undecided + counts.missing === 0
  }
  return allGood ? 0 : 1
}

module.exports = { capturesOf, finishComparison }
