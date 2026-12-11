const { readRuntimeOverlays } = require('./runtime-record')

const cardEntryOf = (overlay) => ({
  id: overlay.id,
  family: 'other',
  ...overlay.homepage,
  name: overlay.homepage?.name ?? overlay.id
})

const refusedCardOf = (overlay, normaliseEntry) => {
  const card = normaliseEntry(cardEntryOf(overlay), 'overlay', {
    toolsUrl: `/tools/real-journeys/${overlay.id}`,
    error: overlay.error
  })
  card.status = 'error'
  card.hasStartPage = false
  card.mount = false
  return card
}

const runningCardOf = (overlay, normaliseEntry) =>
  normaliseEntry(cardEntryOf(overlay), 'overlay', {
    basePath: overlay.setBase,
    entryPath: '',
    toolsUrl: `/tools/real-journeys/${overlay.id}`
  })

const overlayJourneys = ({ normaliseEntry, env = process.env }) =>
  readRuntimeOverlays(env).map((overlay) =>
    overlay.error
      ? refusedCardOf(overlay, normaliseEntry)
      : runningCardOf(overlay, normaliseEntry)
  )

module.exports = { overlayJourneys }
