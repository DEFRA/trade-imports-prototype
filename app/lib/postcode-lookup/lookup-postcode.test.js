import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
const { trackTempDirs } = require('../../../test-support/content-folder')
const { lookupPostcode, POSTCODE_DIR } = require('./lookup-postcode')

const { tempDir, removeAll } = trackTempDirs()

const writeFolder = ({ manifest = true, files = {} }) => {
  const dir = tempDir('postcode-addresses')
  if (manifest) {
    fs.writeFileSync(path.join(dir, 'manifest.json'), '{}')
  }
  for (const [outward, byPostcode] of Object.entries(files)) {
    fs.writeFileSync(
      path.join(dir, `${outward}.json`),
      JSON.stringify(byPostcode)
    )
  }
  return { dir }
}

const folderWithBB4 = () =>
  writeFolder({
    files: { BB4: { BB44AA: ['1 High Street, Rawtenstall', '2 Mill Lane'] } }
  })

afterEach(removeAll)

describe('#lookupPostcode', () => {
  it.each(['BB4 4AA', 'bb44aa', '  Bb4   4aA '])(
    'lists the addresses its outward file holds for %s, with the postcode formatted',
    async (input) => {
      expect(await lookupPostcode(input, folderWithBB4())).toEqual({
        status: 'found',
        postcode: 'BB4 4AA',
        addresses: ['1 High Street, Rawtenstall', '2 Mill Lane']
      })
    }
  )

  it('gives none for a full postcode its outward file does not list', async () => {
    expect(await lookupPostcode('BB4 4AB', folderWithBB4())).toEqual({
      status: 'none',
      postcode: 'BB4 4AB',
      addresses: []
    })
  })

  it('gives none for a postcode whose outward file is absent when the manifest is there', async () => {
    expect(await lookupPostcode('ZE1 0AA', folderWithBB4())).toEqual({
      status: 'none',
      postcode: 'ZE1 0AA',
      addresses: []
    })
  })

  it('is missing for an empty input', async () => {
    expect(await lookupPostcode('   ', folderWithBB4())).toEqual({
      status: 'missing'
    })
  })

  it('is invalid for a part postcode, echoing the trimmed input', async () => {
    expect(await lookupPostcode('  BB4 ', folderWithBB4())).toEqual({
      status: 'invalid',
      input: 'BB4'
    })
  })

  it('refuses a postcode whose outward file is missing from a folder with no manifest, naming the folder and the cause', async () => {
    const { dir } = writeFolder({ manifest: false })

    await expect(lookupPostcode('BB4 4AA', { dir })).rejects.toMatchObject({
      message: `No postcode address files in ${dir}`,
      cause: expect.objectContaining({ code: 'ENOENT' })
    })
  })
})

describe('the committed postcode files', () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(POSTCODE_DIR, 'manifest.json'), 'utf8')
  )
  const outwardFiles = fs
    .readdirSync(POSTCODE_DIR)
    .filter((name) => name !== 'manifest.json')

  it('holds the outward-code files the manifest counts, and the manifest, and nothing else', () => {
    expect(outwardFiles).toHaveLength(manifest.counts.files)
    expect(outwardFiles.every((name) => /^[A-Z0-9]+\.json$/.test(name))).toBe(
      true
    )
  })

  it('keeps every file under 1 MB', () => {
    const sizes = outwardFiles.map(
      (name) => fs.statSync(path.join(POSTCODE_DIR, name)).size
    )

    expect(Math.max(...sizes)).toBeLessThan(1_000_000)
  })

  it('lists for a postcode exactly what its outward file holds', async () => {
    const byPostcode = JSON.parse(
      fs.readFileSync(path.join(POSTCODE_DIR, 'BB4.json'), 'utf8')
    )
    const [postcode, addresses] = Object.entries(byPostcode)[0]

    expect(await lookupPostcode(postcode)).toMatchObject({
      status: 'found',
      addresses
    })
  })
})
