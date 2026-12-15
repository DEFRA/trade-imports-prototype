const fs = require('fs')
const path = require('path')
const yaml = require('js-yaml')
const { loadJourney } = require('../journey-engine/loader')
const { OVERLAYS_DIR } = require('./manifest')

const CONTROL_NAME_IN_TEMPLATE =
  /\b(?:name|namePrefix)\s*[:=]\s*["']([\w-]+)["']/g

const rawPagesOf = (journeyFile) =>
  Object.fromEntries(
    (yaml.load(fs.readFileSync(journeyFile, 'utf8'))?.pages ?? []).map(
      (entry) => [entry.id, entry]
    )
  )

const readBaseRecord = (overlayDir, pageId) => {
  const file = path.join(overlayDir, 'taken', `${pageId}.json`)
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null
}

const templateSourceOf = (overlaysDir, page) => {
  const file = path.join(overlaysDir, `${page.template}.html`)
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : ''
}

const templateControlNamesOf = (source) =>
  [...source.matchAll(CONTROL_NAME_IN_TEMPLATE)].map(([, name]) => name)

const shownNamesOf = (page, overlaysDir) => {
  if (page.type === 'form') {
    return (page.content.fields ?? []).map(({ name }) => name)
  }
  if (page.type === 'custom') {
    return templateControlNamesOf(templateSourceOf(overlaysDir, page))
  }
  return page.field ? [page.field] : []
}

const realControlNames = (record) =>
  (record?.fields ?? []).flatMap((field) => [field.name, ...field.controls])

const kitOnlyNamesOf = (taken) => {
  const realNames = realControlNames(taken.record)
  return taken.shownNames.filter((name) => !realNames.includes(name))
}

const isShown = (shownNames, field) =>
  [field.name, ...(field.controls ?? [])].some((name) =>
    shownNames.includes(name)
  )

const removedRequiredFields = ({ record, shownNames }) =>
  (record.fields ?? []).filter(
    (field) => field.mandatory && !isShown(shownNames, field)
  )

const refusalOfRemovedField = (field, placeholders) => {
  if (field.gateRead) {
    return `the page no longer asks for ${field.name}, which a gate reads to choose a branch, so it cannot be given a placeholder`
  }
  if (placeholders[field.name] === undefined) {
    return `the page no longer asks for ${field.name}, which is required, and states no placeholder for it`
  }
  return null
}

const takenPageOf = ({ page, record, raw, overlaysDir }) => {
  const placeholders = raw.placeholders ?? {}
  const shownNames = shownNamesOf(page, overlaysDir)
  const removed = removedRequiredFields({ record, shownNames })
  const reason = removed
    .map((field) => refusalOfRemovedField(field, placeholders))
    .find(Boolean)
  if (reason) {
    return { refusal: reason }
  }
  return {
    taken: {
      id: page.id,
      slug: record.page.slug,
      location: record.page.location,
      page,
      record,
      shownNames,
      placeholders: Object.fromEntries(
        removed.map((field) => [field.name, placeholders[field.name]])
      )
    }
  }
}

const afterPageOf = ({ after, inventoryRows, pages }) => {
  const realRow = inventoryRows.find((row) => row.id === after)
  if (realRow) {
    return { realRow }
  }
  const newPage = pages.added.find(({ id }) => id === after)
  return newPage ? { newPage } : {}
}

const refusalOfAddedPage = ({
  id,
  after,
  afterPage: { realRow, newPage },
  inventoryRows,
  pages,
  afterPagesTaken
}) => {
  if (!realRow && !newPage) {
    return pages.needsPerson.some((refused) => refused.id === after)
      ? `its after page ${after} is a new page that needs a person`
      : `its after page ${after} is not a page of the real journey or a new page placed earlier`
  }
  if (inventoryRows.some((row) => row.slug === id || row.id === id)) {
    return `its id ${id} is the id of a real page`
  }
  if (afterPagesTaken.has(after)) {
    return `another new page already follows ${after}`
  }
  return null
}

const addedPageOf = ({
  page,
  raw,
  inventoryRows,
  pages,
  afterPagesTaken,
  overlaysDir
}) => {
  const afterPage = afterPageOf({ after: raw.after, inventoryRows, pages })
  const reason = refusalOfAddedPage({
    id: page.id,
    after: raw.after,
    afterPage,
    inventoryRows,
    pages,
    afterPagesTaken
  })
  if (reason) {
    return { refusal: reason }
  }
  afterPagesTaken.add(raw.after)
  const { realRow, newPage } = afterPage
  const headRow = realRow ?? newPage.headRealPage
  return {
    added: {
      id: page.id,
      after: raw.after,
      ...(realRow && { afterSlug: realRow.slug }),
      headRealPage: { id: headRow.id, slug: headRow.slug },
      page,
      shownNames: shownNamesOf(page, overlaysDir)
    }
  }
}

const emptyPages = () => ({ taken: [], added: [], needsPerson: [] })

const sortPages = ({
  journey,
  raws,
  overlayDir,
  overlaysDir,
  inventoryRows
}) => {
  const pages = emptyPages()
  const afterPagesTaken = new Set()
  for (const page of journey.pages) {
    const raw = raws[page.id] ?? {}
    const record = readBaseRecord(overlayDir, page.id)
    const outcome = record
      ? takenPageOf({ page, record, raw, overlaysDir })
      : addedPageOf({
          page,
          raw,
          inventoryRows,
          pages,
          afterPagesTaken,
          overlaysDir
        })
    if (outcome.refusal) {
      console.warn(
        `Overlay ${path.basename(overlayDir)}: page ${page.id} needs a person: ${outcome.refusal}`
      )
      pages.needsPerson.push({ id: page.id, reason: outcome.refusal })
    } else if (outcome.taken) {
      pages.taken.push(outcome.taken)
    } else {
      pages.added.push(outcome.added)
    }
  }
  return pages
}

const filesIn = (dir) =>
  fs.existsSync(dir)
    ? fs
        .readdirSync(dir)
        .sort()
        .map((name) => path.join(dir, name))
    : []

const filesReadFor = ({ overlay, overlayDir }) =>
  [
    path.join(overlayDir, 'journey.yaml'),
    ...['pages', 'taken', 'views'].flatMap((folder) =>
      filesIn(path.join(overlayDir, folder))
    ),
    overlay.inventoryFile
  ].filter(Boolean)

const modifiedTimeOf = (file) =>
  fs.existsSync(file) ? fs.statSync(file).mtimeMs : 'none'

const signatureOf = (files) =>
  files.map((file) => `${file}:${modifiedTimeOf(file)}`).join('|')

const pagesByOverlayDir = new Map()

/**
 * The pages an overlay owns, read from its folder under `overlaysDir`:
 * taken pages (with their base records and stated placeholders), new pages,
 * and pages that need a person with the reason each is refused. Re-read
 * whenever a file it reads changes.
 */
const readOverlayPages = ({ overlay, overlaysDir, inventoryRows }) => {
  const overlayDir = path.join(overlaysDir, overlay.id)
  const journeyFile = path.join(overlayDir, 'journey.yaml')
  if (!fs.existsSync(journeyFile)) {
    return emptyPages()
  }
  const signature = signatureOf(filesReadFor({ overlay, overlayDir }))
  const cached = pagesByOverlayDir.get(overlayDir)
  if (cached?.signature === signature) {
    return cached.pages
  }
  let journey
  try {
    journey = loadJourney(overlay.id, { contentDir: overlaysDir })
  } catch (error) {
    console.warn(`Overlay ${overlay.id}: its own pages were refused`, error)
    return emptyPages()
  }
  const pages = sortPages({
    journey,
    raws: rawPagesOf(journeyFile),
    overlayDir,
    overlaysDir,
    inventoryRows
  })
  pagesByOverlayDir.set(overlayDir, { signature, pages })
  return pages
}

const overlaysDirOf = (overlay) => overlay.overlaysDir ?? OVERLAYS_DIR

const readInventory = (overlay) => {
  try {
    return { rows: JSON.parse(fs.readFileSync(overlay.inventoryFile, 'utf8')) }
  } catch (error) {
    console.warn(
      `Overlay ${overlay.id}: could not read its inventory ${overlay.inventoryFile}`,
      error
    )
    return { missing: error.code === 'ENOENT' }
  }
}

/**
 * The pages a running overlay owns, read from the overlays folder recorded
 * for it. An overlay whose inventory cannot be read owns no pages.
 */
const ownPagesOf = (overlay) => {
  const overlaysDir = overlaysDirOf(overlay)
  if (!fs.existsSync(path.join(overlaysDir, overlay.id, 'journey.yaml'))) {
    return emptyPages()
  }
  const { rows: inventoryRows } = readInventory(overlay)
  if (!inventoryRows) {
    return emptyPages()
  }
  return readOverlayPages({ overlay, overlaysDir, inventoryRows })
}

module.exports = {
  readOverlayPages,
  readInventory,
  realControlNames,
  shownNamesOf,
  kitOnlyNamesOf,
  ownPagesOf,
  overlaysDirOf,
  pagesByOverlayDir
}
