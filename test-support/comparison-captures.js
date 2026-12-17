const fs = require('fs')
const path = require('path')
const { PNG } = require('pngjs')
const { SIDES, captureName } = require('../scripts/walkthrough/steps')

const PICTURE_SIZE = 20

/**
 * A white PNG of `width` by `height` pixels whose first `blackPixels` pixels
 * are black.
 */
const picturePng = ({
  width = PICTURE_SIZE,
  height = PICTURE_SIZE,
  blackPixels = 0
} = {}) => {
  const picture = new PNG({ width, height })
  picture.data.fill(255)
  for (let pixel = 0; pixel < blackPixels; pixel += 1) {
    picture.data.fill(0, pixel * 4, pixel * 4 + 3)
  }
  return PNG.sync.write(picture)
}

/** One captured page: the path it was reached at, its text and its picture. */
const capturedPage = ({
  path: pagePath = '/start',
  text = 'Start page',
  picture = picturePng()
} = {}) => ({ path: pagePath, text, picture })

const numberOf = (index) => String(index + 1).padStart(2, '0')

const writeCapture = ({ folder, side, index, capture }) => {
  const number = numberOf(index)
  const pictureFile = path.join(folder, `${side}-${number}-page.png`)
  const textFile = path.join(folder, `${side}-${number}-text.txt`)
  fs.writeFileSync(pictureFile, capture.picture)
  fs.writeFileSync(textFile, capture.text)
  return [
    {
      name: captureName({
        side,
        number,
        kind: 'picture',
        pathname: capture.path
      }),
      contentType: 'image/png',
      path: pictureFile
    },
    {
      name: captureName({
        side,
        number,
        kind: 'text',
        pathname: capture.path
      }),
      contentType: 'text/plain',
      path: textFile
    }
  ]
}

const specOf = ({ folder, story }) => {
  const attachments = SIDES.flatMap((side) =>
    story[side].flatMap((capture, index) =>
      writeCapture({ folder, side, index, capture })
    )
  )
  const annotations = [
    { type: 'Journey', description: story.pairId },
    { type: 'Slug', description: story.slug },
    { type: 'Walk', description: story.walk },
    { type: 'Postcode', description: story.postcode ?? '' },
    ...(story.sideFailures ?? []).map(({ side, detail }) => ({
      type: `${side} Failed`,
      description: detail
    }))
  ]
  return {
    title: story.name ?? story.walk,
    tests: [
      {
        status: story.sideFailures?.length ? 'unexpected' : 'expected',
        annotations: [],
        results: [{ annotations, attachments }]
      }
    ]
  }
}

/**
 * The report Playwright writes for a comparison run: one suite for each pair,
 * one spec for each story, with each captured page's picture and text
 * attached as the walk attaches them. A story is
 * `{ pairId, slug, walk, postcode?, lifted, converted, sideFailures? }`, its
 * sides lists of `capturedPage` values. The files are written under `folder`.
 */
const comparisonReport = ({ folder, stories }) => {
  const pairIds = [...new Set(stories.map((story) => story.pairId))]
  return {
    suites: pairIds.map((pairId) => ({
      title: pairId,
      specs: stories
        .filter((story) => story.pairId === pairId)
        .map((story) => specOf({ folder, story }))
    }))
  }
}

module.exports = { picturePng, capturedPage, comparisonReport }
