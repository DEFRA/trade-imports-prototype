import { afterEach, describe, expect, it } from 'vitest'
import {
  removeTempDir,
  writeContentFolder
} from '../../../test-support/content-folder'
import { getEdges, layoutLevels, mainChain } from './flow'
import { loadJourney } from './loader'

function contentPage(heading) {
  return `---\ntype: content\n---\n\n# ${heading}\n`
}

function journeyOf(pages) {
  const entries = pages
    .map(({ id, next, links }) => {
      const nextYaml = Array.isArray(next)
        ? `\n    next:\n${next
            .map(
              (rule) =>
                `      - ${rule.when ? `when: { key: path, equals: ${rule.when} }\n        ` : ''}goto: ${rule.goto}`
            )
            .join('\n')}`
        : next
          ? `\n    next: ${next}`
          : ''
      const linksYaml = links
        ? `\n    links:\n${links.map((goto) => `      - goto: ${goto}\n        text: Open ${goto}`).join('\n')}`
        : ''
      return `  - id: ${id}${nextYaml}${linksYaml}`
    })
    .join('\n')
  return {
    yaml: `id: flow\nname: flow\nstart: ${pages[0].id}\npages:\n${entries}\n`,
    pages: Object.fromEntries(pages.map(({ id }) => [id, contentPage(id)]))
  }
}

describe('journey flow', () => {
  const folders = []

  function load(pages) {
    const dir = writeContentFolder({ flow: journeyOf(pages) })
    folders.push(dir)
    return loadJourney('flow', { contentDir: dir })
  }

  afterEach(() => {
    folders.splice(0).forEach(removeTempDir)
  })

  describe('links a custom page lists', () => {
    it('draws an edge from the page to each page it lists', () => {
      const journey = load([
        { id: 'start', next: 'hub' },
        { id: 'hub', links: ['one', 'two'] },
        { id: 'one' },
        { id: 'two' }
      ])

      const edges = getEdges(journey).filter((edge) => edge.fromId === 'hub')

      expect(edges.map((edge) => [edge.toId, edge.kind, edge.label])).toEqual([
        ['one', 'link', 'Open one'],
        ['two', 'link', 'Open two']
      ])
    })
  })

  describe('the main chain', () => {
    it('carries on through a conditional rule when the default loops back', () => {
      const journey = load([
        { id: 'start', next: 'record' },
        {
          id: 'record',
          next: [{ when: 'later', goto: 'done' }, { goto: 'start' }]
        },
        { id: 'done' }
      ])

      expect(mainChain(journey)).toEqual(['start', 'record', 'done'])
    })
  })

  describe('rows for the screen wall', () => {
    it('puts each page of a branch that rejoins the chain n steps short of it n rows above', () => {
      const journey = load([
        { id: 'start', next: 'a' },
        {
          id: 'a',
          next: [{ when: 'branch', goto: 'p' }, { goto: 'b' }]
        },
        { id: 'b', next: 'c' },
        { id: 'c', next: 'd' },
        { id: 'p', next: 'q' },
        { id: 'q', next: 'd' },
        { id: 'd' }
      ])

      const rows = layoutLevels(journey)
      const rowOfPage = (id) =>
        rows.findIndex((row) => row.pages.some((page) => page.id === id))

      expect(rowOfPage('p')).toBe(rowOfPage('b'))
      expect(rowOfPage('q')).toBe(rowOfPage('c'))
    })
  })
})
