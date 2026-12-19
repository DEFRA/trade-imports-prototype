const pixelmatch = require('pixelmatch')
const { PNG } = require('pngjs')
const {
  PICTURE_DIFFERENCE_LIMIT
} = require('../../app/lib/heroku/conversion-check')

const canvasHolding = (picture, { width, height }) => {
  const paddingPixel = [255, 0, 255, 255]
  const canvas = new PNG({ width, height })
  for (let offset = 0; offset < canvas.data.length; offset += 4) {
    canvas.data.set(paddingPixel, offset)
  }
  PNG.bitblt(picture, canvas, 0, 0, picture.width, picture.height, 0, 0)
  return canvas
}

const pictureDifference = (liftedPicture, convertedPicture) => {
  const lifted = PNG.sync.read(liftedPicture)
  const converted = PNG.sync.read(convertedPicture)
  const size = {
    width: Math.max(lifted.width, converted.width),
    height: Math.max(lifted.height, converted.height)
  }
  const difference = new PNG(size)
  const differing = pixelmatch(
    canvasHolding(lifted, size).data,
    canvasHolding(converted, size).data,
    difference.data,
    size.width,
    size.height,
    { threshold: 0.1 }
  )
  return {
    fraction: differing / (size.width * size.height),
    picture: PNG.sync.write(difference)
  }
}

const DRAFT_REFERENCE = /GBN-[A-Z]{2}-\d{2}-[0-9A-Z]{6}/g

const maskDraftReferences = (text) =>
  text.replace(DRAFT_REFERENCE, 'GBN-XX-00-DRAFT0')

const sameText = (liftedText, convertedText) =>
  maskDraftReferences(liftedText) === maskDraftReferences(convertedText)

const passes = ({ liftedText, convertedText, difference }) =>
  sameText(liftedText, convertedText) && difference < PICTURE_DIFFERENCE_LIMIT

const comparePair = (step, lifted, converted) => {
  const { fraction, picture } = pictureDifference(
    lifted.picture,
    converted.picture
  )
  const page = {
    step,
    liftedPath: lifted.path,
    convertedPath: converted.path,
    liftedText: lifted.text,
    convertedText: converted.text,
    difference: fraction
  }
  if (passes(page)) {
    return { ...page, outcome: 'passed' }
  }
  return {
    ...page,
    outcome: 'failed',
    reason: sameText(lifted.text, converted.text) ? 'picture' : 'text',
    pictures: {
      lifted: lifted.picture,
      converted: converted.picture,
      difference: picture
    }
  }
}

const missingOn = (step, lifted, converted) => ({
  step,
  liftedPath: lifted?.path ?? null,
  convertedPath: converted?.path ?? null,
  outcome: 'missing',
  reason: lifted ? 'convertedMissing' : 'liftedMissing'
})

const comparePages = ({ lifted, converted }) =>
  Array.from(
    { length: Math.max(lifted.length, converted.length) },
    (_, index) =>
      lifted[index] && converted[index]
        ? comparePair(index + 1, lifted[index], converted[index])
        : missingOn(index + 1, lifted[index], converted[index])
  )

module.exports = { comparePages }
