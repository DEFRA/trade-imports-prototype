import { describe, it, expect, afterEach } from 'vitest'
import { overlayJourneys } from './overlay-cards'
import { writeRuntimeRecord, RECORD_ENV } from './runtime-record'

const { trackTempDirs } = require('../../../test-support/content-folder')
const { getJourneys } = require('../../config/shared/journeys')

const { tempDir, removeAll } = trackTempDirs()

const recordWith = (overlays) => {
  const dir = tempDir('record')
  return { [RECORD_ENV]: writeRuntimeRecord(dir, overlays) }
}

const normaliseEntry = (raw, source, extra) => ({
  id: raw.id,
  source,
  title: raw.name,
  entryUrl: `${extra.basePath}${extra.entryPath}`,
  toolsUrl: extra.toolsUrl,
  error: extra.error
})

afterEach(() => {
  removeAll()
  delete process.env[RECORD_ENV]
})

describe('#overlayJourneys', () => {
  it('gives a running overlay a card entering at its set base and an error card for a refused one', () => {
    const env = recordWith([
      { id: 'high-risk-plants', setBase: '/high-risk-plants', port: 1 },
      { id: 'second', error: 'Overlay second refused: a set holds one overlay' }
    ])

    const cards = overlayJourneys({ normaliseEntry, env })

    expect(cards).toEqual([
      expect.objectContaining({
        id: 'high-risk-plants',
        entryUrl: '/high-risk-plants',
        toolsUrl: '/tools/real-journeys/high-risk-plants'
      }),
      expect.objectContaining({
        id: 'second',
        status: 'error',
        error: 'Overlay second refused: a set holds one overlay'
      })
    ])
  })

  it('reaches the homepage registry through getJourneys', () => {
    process.env[RECORD_ENV] = recordWith([
      { id: 'high-risk-plants', setBase: '/high-risk-plants', port: 1 }
    ])[RECORD_ENV]

    const ids = getJourneys().map((journey) => journey.id)

    expect(ids).toContain('high-risk-plants')
  })
})
