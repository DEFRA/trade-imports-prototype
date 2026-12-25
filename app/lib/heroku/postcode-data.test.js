const fs = require('fs')
const path = require('path')
import { describe, it, expect, afterEach, vi } from 'vitest'
const { trackTempDirs } = require('../../../test-support/content-folder')
const {
  initHerokuRepo,
  POSTCODE_FILE
} = require('../../../test-support/heroku-repo')
const { prepareHerokuPostcodeData } = require('./postcode-data')

const { tempDir, removeAll } = trackTempDirs()

afterEach(() => {
  removeAll()
  vi.restoreAllMocks()
})

describe('#prepareHerokuPostcodeData', { timeout: 30000 }, () => {
  it('extracts only the postcode folder at the recorded commit', async () => {
    const { repoDir, head } = initHerokuRepo()
    const targetDir = tempDir('postcodes')

    await prepareHerokuPostcodeData({
      record: { repository: repoDir, commit: head },
      targetDir,
      workRoot: tempDir('work')
    })

    expect(fs.readdirSync(targetDir).sort()).toEqual(['.ready', 'AB1.json'])
    expect(fs.readFileSync(path.join(targetDir, 'AB1.json'), 'utf8')).toBe(
      fs.readFileSync(path.join(repoDir, POSTCODE_FILE), 'utf8')
    )
  })

  it('fetches nothing when the folder is ready for that commit', async () => {
    const { repoDir, head } = initHerokuRepo()
    const targetDir = tempDir('postcodes')
    await prepareHerokuPostcodeData({
      record: { repository: repoDir, commit: head },
      targetDir,
      workRoot: tempDir('work')
    })

    await prepareHerokuPostcodeData({
      record: { repository: path.join(repoDir, 'gone'), commit: head },
      targetDir,
      workRoot: tempDir('work')
    })

    expect(fs.existsSync(path.join(targetDir, 'AB1.json'))).toBe(true)
  })

  it('leaves no bare repository behind, whether the prepare succeeds or fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { repoDir, head } = initHerokuRepo()
    const workRoot = tempDir('work')

    await prepareHerokuPostcodeData({
      record: { repository: repoDir, commit: head },
      targetDir: tempDir('postcodes'),
      workRoot
    })
    await expect(
      prepareHerokuPostcodeData({
        record: { repository: repoDir, commit: 'b'.repeat(40) },
        targetDir: tempDir('postcodes'),
        workRoot
      })
    ).rejects.toThrow()

    expect(fs.readdirSync(workRoot)).toEqual([])
  })

  it('refuses a commit the repository lacks, naming the repository, the commit and the step', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { repoDir } = initHerokuRepo()
    const missing = 'b'.repeat(40)

    await expect(
      prepareHerokuPostcodeData({
        record: { repository: repoDir, commit: missing },
        targetDir: tempDir('postcodes'),
        workRoot: tempDir('work')
      })
    ).rejects.toThrow(
      `Preparing Heroku postcode data (${repoDir} at ${missing}) failed at fetch`
    )
  })
})
