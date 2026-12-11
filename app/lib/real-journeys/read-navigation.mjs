import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const [flowFile, outFile] = process.argv.slice(2)

const { sections } = await import(pathToFileURL(flowFile).href)

const isSection = (section) =>
  typeof section?.id === 'string' &&
  Array.isArray(section.pages) &&
  section.pages.every(
    (page) => typeof page?.id === 'string' && typeof page.slug === 'string'
  )

if (
  !Array.isArray(sections) ||
  sections.length === 0 ||
  !sections.every(isSection)
) {
  throw new Error(
    `${flowFile} does not export "sections" as a list of {id, pages: [{id, slug}]}`
  )
}

const rows = sections
  .flatMap((section) =>
    section.pages.map((page) => ({
      section: section.id,
      id: page.id,
      slug: page.slug
    }))
  )
  .map((row, index) => ({ ...row, order: index + 1 }))

writeFileSync(outFile, `${JSON.stringify(rows, null, 2)}\n`)
