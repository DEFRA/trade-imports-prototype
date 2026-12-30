import { describe, expect, it } from 'vitest'

const fs = require('fs')
const path = require('path')

const REPO_DIR = path.join(__dirname, '..', '..', '..')
const CONTENT_DIR = path.join(REPO_DIR, 'content')
const ASSETS_DIR = path.join(REPO_DIR, 'app', 'assets')

const markdownFilesUnder = (dir) =>
  fs
    .readdirSync(dir, { recursive: true })
    .filter((file) => file.endsWith('.md'))
    .map((file) => path.join(dir, file))

const publicImagePathsIn = (file) =>
  [
    ...fs.readFileSync(file, 'utf8').matchAll(/\/public\/(images\/[^)\s"']+)/g)
  ].map((match) => match[1])

describe('the images the content shows from the prototype', () => {
  const references = markdownFilesUnder(CONTENT_DIR).flatMap((file) =>
    publicImagePathsIn(file).map((image) => ({
      page: path.relative(REPO_DIR, file),
      image
    }))
  )

  it('are each served from the assets folder', () => {
    expect(
      references.filter(
        ({ image }) => !fs.existsSync(path.join(ASSETS_DIR, image))
      )
    ).toEqual([])
  })

  it('include the mock One Login QR code', () => {
    expect(references.map(({ image }) => image)).toContain(
      'images/one-login-qr-code.svg'
    )
  })
})
