const fs = require('fs')
const path = require('path')
const { pathToFileURL } = require('url')
const sass = require('sass')

const PROTOTYPE_ROOT = path.join(__dirname, '..', '..')
const GOVUK_BASE = path.join(
  path.dirname(require.resolve('govuk-frontend/package.json')),
  'dist',
  'govuk',
  'base'
)
const MOJ_SCHEME = 'prototype-moj-frontend:'
const PACKAGE_SCHEME = 'prototype-package:'
const IMAGE_FILE = /\.(png|svg|ico|jpe?g|gif|webp)$/i

const isGovukFrontend = (url) =>
  /^(pkg:|(\.\.?\/)+node_modules\/)?govuk-frontend$/.test(url)

const isMojFrontend = (url) =>
  /^(pkg:)?@ministryofjustice\/frontend(\/|$)/.test(url)

const packageSpecifierOf = (url) => url.replace(/^pkg:/, '')

const installedFileOf = (specifier) =>
  path.join(PROTOTYPE_ROOT, 'node_modules', specifier)

const isPackageImport = (url) =>
  url.startsWith('pkg:') || !/^(\.|\/|file:)/.test(url)

const refuseUnresolvedImport = ({ specifier }) => {
  throw new Error(
    `Cannot resolve @use "${specifier}": not beside the stylesheet and not a package the prototype has`
  )
}

const govukFrontendImporter = {
  findFileUrl(url) {
    return isGovukFrontend(url) ? pathToFileURL(GOVUK_BASE) : null
  }
}

const clientFolderOf = (treeDir) => path.join(treeDir, 'src', 'client')

const LOAD_PATH_FOLDERS = [
  '',
  'src/client/stylesheets',
  'src/server/common/components',
  'src/server/common/templates/partials'
]

const loadPathsOf = (treeDir) =>
  LOAD_PATH_FOLDERS.map((folder) => path.join(treeDir, folder)).filter(
    (folder) => fs.existsSync(folder)
  )

const isStylesheetIn = ({ folder, specifier }) => {
  const target = path.join(folder, specifier)
  const partial = path.join(path.dirname(target), `_${path.basename(target)}`)
  return ['.scss', '.sass', '.css'].some(
    (extension) =>
      fs.existsSync(`${target}${extension}`) ||
      fs.existsSync(`${partial}${extension}`)
  )
}

const onceLeftOutWarnerOf = ({ journey, log }) => {
  const warnedSpecifiers = new Set()
  return (canonicalUrl) => {
    const specifier = packageSpecifierOf(
      decodeURIComponent(canonicalUrl.pathname)
    )
    if (warnedSpecifiers.has(specifier)) return
    warnedSpecifiers.add(specifier)
    log(
      `Left out ${specifier} from the stylesheet of ${journey}: MoJ Frontend styles are not compiled into a snapshot.`
    )
  }
}

const prototypePackageImporterOf = ({ loadPaths, warnLeftOut }) => ({
  canonicalize(url) {
    if (isMojFrontend(url)) return new URL(`${MOJ_SCHEME}${url}`)
    if (!isPackageImport(url)) return null
    const specifier = packageSpecifierOf(url)
    if (fs.existsSync(installedFileOf(specifier))) {
      return new URL(`${PACKAGE_SCHEME}${specifier}`)
    }
    if (loadPaths.some((folder) => isStylesheetIn({ folder, specifier }))) {
      return null
    }
    return refuseUnresolvedImport({ specifier })
  },
  load(canonicalUrl) {
    if (canonicalUrl.protocol === MOJ_SCHEME) {
      warnLeftOut(canonicalUrl)
      return { contents: '', syntax: 'scss' }
    }
    const file = installedFileOf(decodeURIComponent(canonicalUrl.pathname))
    return {
      contents: fs.readFileSync(file, 'utf8'),
      syntax: file.endsWith('.css') ? 'css' : 'scss'
    }
  }
})

const entryOf = (treeDir) =>
  path.join(clientFolderOf(treeDir), 'stylesheets', 'application.scss')

const compileStylesheet = ({ treeDir, journey, log }) => {
  const loadPaths = loadPathsOf(treeDir)
  return sass.compile(entryOf(treeDir), {
    importers: [
      govukFrontendImporter,
      prototypePackageImporterOf({
        loadPaths,
        warnLeftOut: onceLeftOutWarnerOf({ journey, log })
      })
    ],
    loadPaths,
    quietDeps: true,
    logger: sass.Logger.silent
  }).css
}

const imageFilesOf = (treeDir) => {
  const clientFolder = clientFolderOf(treeDir)
  if (!fs.existsSync(clientFolder)) return []
  return fs
    .readdirSync(clientFolder, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && IMAGE_FILE.test(entry.name))
    .map((entry) => path.join(entry.parentPath, entry.name))
}

const writeImages = ({ treeDir, assetsDir }) =>
  imageFilesOf(treeDir).forEach((file) => {
    const target = path.join(
      assetsDir,
      path.relative(clientFolderOf(treeDir), file)
    )
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.copyFileSync(file, target)
  })

const writeAssets = ({ treeDir, assetsDir, journey, log = console.error }) => {
  fs.mkdirSync(assetsDir, { recursive: true })
  fs.writeFileSync(
    path.join(assetsDir, 'application.css'),
    compileStylesheet({ treeDir, journey, log })
  )
  writeImages({ treeDir, assetsDir })
}

module.exports = { writeAssets }
