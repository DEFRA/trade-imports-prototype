import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
const { trackTempDirs } = require('../../test-support/content-folder')
const { writeAssets } = require('./stylesheet')

const folders = trackTempDirs()

const treeWith = (files) => {
  const treeDir = folders.tempDir('stylesheet-tree')
  Object.entries(files).forEach(([file, contents]) => {
    const target = path.join(treeDir, file)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, contents)
  })
  return treeDir
}

const entryFile = 'src/client/stylesheets/application.scss'

afterEach(() => folders.removeAll())

describe('#writeAssets', () => {
  it('compiles a GOV.UK Frontend import from the prototype', () => {
    const treeDir = treeWith({
      [entryFile]:
        '@use "pkg:govuk-frontend" as *;\n.app-banner { color: govuk-colour("red") }\n'
    })
    const assetsDir = folders.tempDir('assets')

    writeAssets({ treeDir, assetsDir })

    expect(
      fs.readFileSync(path.join(assetsDir, 'application.css'), 'utf8')
    ).toBe('.app-banner {\n  color: #ca3535;\n}')
  })

  it('compiles a MOJ Frontend import as no rules of its own', () => {
    const treeDir = treeWith({
      [entryFile]:
        '@use "@ministryofjustice/frontend/moj/components/search/search";\n.app-banner { margin: 0 }\n'
    })
    const assetsDir = folders.tempDir('assets')

    writeAssets({ treeDir, assetsDir })

    expect(
      fs.readFileSync(path.join(assetsDir, 'application.css'), 'utf8')
    ).toBe('.app-banner {\n  margin: 0;\n}')
  })

  it('writes one warning naming the journey and the MoJ Frontend import it left out, however often it is imported', () => {
    const treeDir = treeWith({
      [entryFile]:
        '@use "@ministryofjustice/frontend/moj/components/search/search";\n@forward "@ministryofjustice/frontend/moj/components/search/search";\n'
    })
    const warnings = []

    writeAssets({
      treeDir,
      assetsDir: folders.tempDir('assets'),
      journey: 'live-animals',
      log: (line) => warnings.push(line)
    })

    expect(warnings).toEqual([
      'Left out @ministryofjustice/frontend/moj/components/search/search from the stylesheet of live-animals: MoJ Frontend styles are not compiled into a snapshot.'
    ])
  })

  it("compiles an import found in the frontend's own stylesheets folder, not beside the importing stylesheet", () => {
    const treeDir = treeWith({
      [entryFile]: '@use "core/header";\n',
      'src/client/stylesheets/core/_header.scss':
        '@use "variables/colours" as *;\n.app-header { color: $brand }\n',
      'src/client/stylesheets/variables/_colours.scss': '$brand: #123456;\n'
    })
    const assetsDir = folders.tempDir('assets')

    writeAssets({ treeDir, assetsDir })

    expect(
      fs.readFileSync(path.join(assetsDir, 'application.css'), 'utf8')
    ).toBe('.app-header {\n  color: #123456;\n}')
  })

  it('refuses an import found neither beside the stylesheet nor in the prototype', () => {
    const treeDir = treeWith({
      [entryFile]: '@use "not-a-prototype-package/styles";\n'
    })

    expect(() =>
      writeAssets({ treeDir, assetsDir: folders.tempDir('assets') })
    ).toThrow(
      'Cannot resolve @use "not-a-prototype-package/styles": not beside the stylesheet and not a package the prototype has'
    )
  })

  it('copies each image under the client folder, with the same bytes', () => {
    const logo = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0xff])
    const treeDir = treeWith({ [entryFile]: '.a { margin: 0 }\n' })
    fs.mkdirSync(path.join(treeDir, 'src/client/images'), { recursive: true })
    fs.writeFileSync(path.join(treeDir, 'src/client/images/logo.png'), logo)
    const assetsDir = folders.tempDir('assets')

    writeAssets({ treeDir, assetsDir })

    expect(
      fs.readFileSync(path.join(assetsDir, 'images/logo.png')).equals(logo)
    ).toBe(true)
  })
})
