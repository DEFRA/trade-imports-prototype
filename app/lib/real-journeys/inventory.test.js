const fs = require('fs')
const path = require('path')
import { describe, it, expect, afterEach } from 'vitest'
const { trackTempDirs } = require('../../../test-support/content-folder')
const { readNavigation } = require('./inventory')

const { tempDir, removeAll } = trackTempDirs()
const checkoutWithFlow = (flowSource) => {
  const dir = tempDir('checkout')
  const flowFile = path.join(dir, 'flow.mjs')
  fs.writeFileSync(flowFile, flowSource)
  return { flowFile, outFile: path.join(dir, 'inventory.json') }
}

afterEach(removeAll)

describe('#readNavigation', () => {
  it('writes one row per page in flow order with section, id, slug and order', () => {
    const files = checkoutWithFlow(`export const sections = [
      { id: 'first', pages: [{ id: 'a', slug: 'a-slug' }, { id: 'b', slug: 'b-slug' }] },
      { id: 'second', pages: [{ id: 'c', slug: 'c-slug' }] }
    ]`)

    const rows = readNavigation({ nodeBin: process.execPath, ...files })

    expect(rows).toEqual([
      { section: 'first', id: 'a', slug: 'a-slug', order: 1 },
      { section: 'first', id: 'b', slug: 'b-slug', order: 2 },
      { section: 'second', id: 'c', slug: 'c-slug', order: 3 }
    ])
  })

  it('refuses a module without sections, naming the file', () => {
    const files = checkoutWithFlow('export const other = 1')

    expect(() =>
      readNavigation({ nodeBin: process.execPath, ...files })
    ).toThrow(`${files.flowFile} does not export "sections"`)
  })
})
