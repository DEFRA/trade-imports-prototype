const fs = require('fs')
const path = require('path')
const { slugOf } = require('../plan')
const { annotatedResultOf, descriptionsOf, specsOf } = require('../verdict')

const copyInto = (folder, from, name) => {
  fs.mkdirSync(folder, { recursive: true })
  fs.copyFileSync(from, path.join(folder, name))
  return name
}

const mediaOfSpec = (spec, mediaRoot) => {
  const { result, annotations } = annotatedResultOf(spec)
  const [journeyId] = descriptionsOf(annotations, 'Journey')
  const [slug] = descriptionsOf(annotations, 'Slug')
  if (!journeyId || !slug) {
    return null
  }
  const journeyFolder = slugOf(journeyId)
  const folderName = slugOf(slug)
  const folder = path.join(mediaRoot, journeyFolder, folderName)
  const relative = (name) =>
    path.posix.join('media', journeyFolder, folderName, name)
  const attachments = (result?.attachments ?? []).filter(
    (attachment) => attachment.path
  )
  const video = attachments.find(({ name }) => name === 'video')
  const pictures = attachments
    .filter(({ contentType }) => contentType === 'image/jpeg')
    .map((attachment, index) =>
      copyInto(
        folder,
        attachment.path,
        `${String(index + 1).padStart(2, '0')}-${slugOf(attachment.name)}.jpg`
      )
    )
  return {
    journeyId,
    slug,
    video: video ? relative(copyInto(folder, video.path, 'walk.webm')) : null,
    pictures: pictures.map(relative)
  }
}

const copyMedia = ({ report, siteDir }) => {
  const found = specsOf(report?.suites)
    .map((spec) => mediaOfSpec(spec, path.join(siteDir, 'media')))
    .filter(Boolean)
  return (journeyId, slug) =>
    found.find((entry) => entry.journeyId === journeyId && entry.slug === slug)
}

module.exports = { copyMedia }
