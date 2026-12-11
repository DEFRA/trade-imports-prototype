import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { loadJourney } from './loader'
import { captureScreen } from './screenshots'
import {
  loadableJourney,
  removeTempDir,
  writeContentFolder
} from '../../../test-support/content-folder'
import { startPageServer } from '../../../test-support/page-server'

const JPEG_START = [0xff, 0xd8, 0xff]
const SPEC_TIMEOUT_MS = 60 * 1000

describe('capturing a screen', () => {
  let contentDir
  let journey
  let server

  beforeAll(async () => {
    contentDir = writeContentFolder({ demo: loadableJourney('demo') })
    journey = loadJourney('demo', { contentDir })
    server = await startPageServer()
  })

  afterAll(async () => {
    await server.close()
    removeTempDir(contentDir)
  })

  async function captureStart() {
    return captureScreen(journey, { baseUrl: server.url, pageId: 'start' })
  }

  it(
    'finds an installed browser when the browsers path points at an empty folder',
    async () => {
      const emptyFolder = fs.mkdtempSync(path.join(os.tmpdir(), 'browsers-'))
      process.env.PLAYWRIGHT_BROWSERS_PATH = emptyFolder

      const { buffer } = await captureStart()

      expect([...buffer.subarray(0, 3)]).toEqual(JPEG_START)
      removeTempDir(emptyFolder)
    },
    SPEC_TIMEOUT_MS
  )

  it(
    'finishes a page that sets large cookies and holds a connection open',
    async () => {
      const { buffer } = await captureStart()

      expect([...buffer.subarray(0, 3)]).toEqual(JPEG_START)
    },
    SPEC_TIMEOUT_MS
  )
})
