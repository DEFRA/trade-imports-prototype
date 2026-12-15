const fs = require('fs')
const path = require('path')
const { overlaysDirOf, kitOnlyNamesOf, ownPagesOf } = require('./overlay-pages')

const NEEDS_ENGINEERING = 'Needs engineering:'

const readOverlayJson = (overlay, name) => {
  const file = path.join(overlaysDirOf(overlay), overlay.id, name)
  if (!fs.existsSync(file)) {
    return {}
  }
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (error) {
    console.warn(`Overlay ${overlay.id}: could not read ${file}`, error)
    return {}
  }
}

const optionValuesOf = (options = []) =>
  options.map((option) => String(option.value))

const keptOptionsOf = (page) => optionValuesOf(page.content?.options)

const baseOptionsOf = (record, fieldName) =>
  record.export?.fields?.find((field) => field.name === fieldName)?.options

const extraFieldItem = ({ page, name, requirements }) => ({
  kind: 'answer',
  pageId: page.id,
  name,
  requirements,
  check: `${NEEDS_ENGINEERING} the real page has no field called ${name}, so no obligation sits behind this answer.`
})

const extraOptionItem = ({ page, value, requirements }) => ({
  kind: 'option',
  pageId: page.id,
  name: value,
  requirements,
  check: `${NEEDS_ENGINEERING} the real ${page.field} field does not offer the option ${value}.`
})

const newPageItem = ({ added, name, requirements }) => ({
  kind: 'new-page-answer',
  pageId: added.id,
  name,
  requirements,
  check: `${NEEDS_ENGINEERING} the real service has nowhere to keep the answer ${name} on the new page ${added.id}.`
})

const itemsOfTakenPage = ({ taken, requirementsOf }) => {
  const requirements = requirementsOf(taken.id)
  const extraFields = kitOnlyNamesOf(taken).map((name) =>
    extraFieldItem({ page: taken.page, name, requirements })
  )
  const baseValues = optionValuesOf(
    baseOptionsOf(taken.record, taken.page.field)
  )
  const extraOptions = taken.record.export
    ? keptOptionsOf(taken.page)
        .filter((value) => !baseValues.includes(value))
        .map((value) =>
          extraOptionItem({ page: taken.page, value, requirements })
        )
    : []
  return [...extraFields, ...extraOptions]
}

const itemsOfAddedPage = ({ added, requirementsOf }) =>
  added.shownNames.map((name) =>
    newPageItem({
      added,
      name,
      requirements: requirementsOf(added.headRealPage.id)
    })
  )

const isStillOwned = (pages, pageId) =>
  [...pages.taken, ...pages.added, ...pages.needsPerson].some(
    ({ id }) => id === pageId
  )

const isBuiltDifferently = (builtDifferently, item) =>
  builtDifferently.some(
    ({ page, fields }) => page === item.pageId && fields.includes(item.name)
  )

/**
 * What the overlay's own pages ask for that the real service lacks, each
 * item with its "needs engineering" check and the requirement ids of the
 * real page it sits on, and what a pin bump found engineering built
 * differently. `notBuiltYet` holds the items of pages still in the overlay
 * that are not built differently.
 */
const prototypeOnlyOf = (overlay) => {
  const pages = ownPagesOf(overlay)
  const { pages: requirementsByPage = {} } = readOverlayJson(
    overlay,
    'requirements.json'
  )
  const { builtDifferently: reported = [] } = readOverlayJson(
    overlay,
    'pin-bump.json'
  )
  const requirementsOf = (pageId) => requirementsByPage[pageId] ?? []
  const builtDifferently = reported.filter(({ page }) =>
    isStillOwned(pages, page)
  )
  const items = [
    ...pages.taken.flatMap((taken) =>
      itemsOfTakenPage({ taken, requirementsOf })
    ),
    ...pages.added.flatMap((added) =>
      itemsOfAddedPage({ added, requirementsOf })
    )
  ]
  return {
    notBuiltYet: items.filter(
      (item) => !isBuiltDifferently(builtDifferently, item)
    ),
    builtDifferently
  }
}

module.exports = { prototypeOnlyOf }
