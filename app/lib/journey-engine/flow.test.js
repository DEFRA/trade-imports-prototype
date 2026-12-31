import { afterEach, describe, expect, it } from 'vitest'
import {
  removeTempDir,
  writeContentFolder
} from '../../../test-support/content-folder'
import {
  copyAddressesOf,
  getEdges,
  isExitPage,
  journeyScenarios,
  layoutLevels,
  mainChain,
  previewAddressOf,
  sampleVia,
  sampleAddressOf
} from './flow'
import { loadJourney } from './loader'

function contentPage(heading) {
  return `---\ntype: content\n---\n\n# ${heading}\n`
}

function journeyOf(pages) {
  const entries = pages
    .map(({ id, next, links, ownRow }) => {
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
      const ownRowYaml = ownRow ? '\n    ownRow: true' : ''
      return `  - id: ${id}${nextYaml}${linksYaml}${ownRowYaml}`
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

  describe('the exit page test', () => {
    it.each([
      ['has no next', {}, true],
      ['has an empty next', { next: [] }, true],
      ['has a next rule', { next: [{ goto: 'done' }] }, false]
    ])('a page that %s is an exit page: %s', (_title, page, expected) => {
      expect(isExitPage(page)).toBe(expected)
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

    const rowIdsOf = (journey) =>
      layoutLevels(journey).map((row) => row.pages.map((page) => page.id))

    it('puts a branch page beside the page that leads to it', () => {
      const journey = load([
        { id: 'start', next: 'a' },
        { id: 'a', next: [{ when: 'sign', goto: 's' }, { goto: 'b' }] },
        { id: 's' },
        { id: 'b' }
      ])

      expect(rowIdsOf(journey)).toEqual([['start'], ['a', 's'], ['b']])
    })

    it('gives an ownRow page a row of its own straight below the page that leads to it', () => {
      const journey = load([
        { id: 'start', next: 'a' },
        { id: 'a', next: [{ when: 'sign', goto: 's' }, { goto: 'b' }] },
        { id: 's', ownRow: true },
        { id: 'b' }
      ])

      expect(rowIdsOf(journey)).toEqual([['start'], ['a'], ['s'], ['b']])
    })
  })

  describe('the caption of a sample state on the screen wall', () => {
    const twoWaysIn = () =>
      load([
        {
          id: 'start',
          next: [
            { when: 'business', goto: 'business-address' },
            { when: 'individual', goto: 'individual-address' },
            { goto: 'elsewhere' }
          ]
        },
        { id: 'business-address', next: 'review' },
        { id: 'individual-address', next: 'review' },
        { id: 'elsewhere' },
        { id: 'review' }
      ])

    it('names the one page its sample answers come through', () => {
      expect(sampleVia(twoWaysIn(), 'review', { path: 'business' })).toBe(
        'From business-address'
      )
    })

    it('names the other page for the other answers', () => {
      expect(sampleVia(twoWaysIn(), 'review', { path: 'individual' })).toBe(
        'From individual-address'
      )
    })

    it('is null when the answers come through no way in', () => {
      expect(sampleVia(twoWaysIn(), 'review', {})).toBeNull()
    })

    it('is null when the answers rule no way in out', () => {
      const journey = load([
        { id: 'start', next: [{ when: 'a', goto: 'p' }, { goto: 'q' }] },
        { id: 'p', next: 'review' },
        { id: 'q', next: 'review' },
        { id: 'review' }
      ])

      expect(sampleVia(journey, 'review', { path: 'a' })).toBeNull()
    })
  })

  describe('the scenarios of a journey', () => {
    const scenariosOf = (copyId = 'other') => {
      const dir = writeContentFolder({
        flow: {
          yaml: `id: flow
name: flow
start: start
pages:
  - id: start
    next: question
  - id: question
    preview:
      variants:
        - id: lived
          label: A live sample
          live: true
          data: { answer: one }
        - id: shown
          label: A previewed sample
          data: { answer: two }
`,
          pages: {
            start: contentPage('Start'),
            question: contentPage('Question'),
            [`question~${copyId}`]: contentPage('Other question')
          }
        }
      })
      folders.push(dir)
      return journeyScenarios(loadJourney('flow', { contentDir: dir }))
    }

    it('opens a live sample at its scenario address and a previewed sample at its preview with that variant', () => {
      const [{ samples }] = scenariosOf()

      expect(samples.map(({ id, address }) => [id, address])).toEqual([
        ['lived', '/flow/question?_scenario=lived'],
        ['shown', '/flow/question?preview=1&variant=shown']
      ])
    })

    it('opens the standard state as a preview', () => {
      const [{ standard }] = scenariosOf()

      expect(standard.address).toBe('/flow/question?preview=1')
    })

    it('opens a copy variant as a preview with that copy and shares it as the journey start with that copy', () => {
      const [{ copies }] = scenariosOf()

      expect(
        copies.map(({ address, shareAddress }) => [address, shareAddress])
      ).toEqual([
        ['/flow/question?preview=1&_copy=other', '/flow/start?copy=other']
      ])
    })

    it('opens a copy variant named b from its question~b file', () => {
      const [{ copies }] = scenariosOf('b')

      expect(
        copies.map(({ address, shareAddress }) => [address, shareAddress])
      ).toEqual([['/flow/question?preview=1&_copy=b', '/flow/start?copy=b']])
    })
  })

  describe('the scenario address helpers', () => {
    const page = { path: '/flow/question' }

    it('opens a page as a preview', () => {
      expect(previewAddressOf(page)).toBe('/flow/question?preview=1')
    })

    it('opens a page as an embedded preview when asked', () => {
      expect(previewAddressOf(page, { embed: true })).toBe(
        '/flow/question?preview=1&embed=1'
      )
    })

    it('opens a live sample at its scenario and any other sample as a preview with its variant', () => {
      expect(sampleAddressOf(page, { id: 'lived', live: true })).toBe(
        '/flow/question?_scenario=lived'
      )
      expect(sampleAddressOf(page, { id: 'shown' })).toBe(
        '/flow/question?preview=1&variant=shown'
      )
    })

    it('opens a copy as a preview and shares it as the journey start with that copy', () => {
      expect(copyAddressesOf(page, { id: 'other' }, '/flow/start')).toEqual({
        address: '/flow/question?preview=1&_copy=other',
        shareAddress: '/flow/start?copy=other'
      })
    })
  })
})
