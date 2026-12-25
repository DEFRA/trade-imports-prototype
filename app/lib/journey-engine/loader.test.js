import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  writeContentFolder,
  writeJourney,
  loadableJourney,
  brokenJourney,
  removeTempDir
} from '../../../test-support/content-folder'
import {
  answerLabels,
  getJourneyIds,
  loadableJourneys,
  loadJourney,
  resolveSummaryPath
} from './loader'

describe('journey loader', () => {
  const folders = []

  function contentFolder(journeys) {
    const dir = writeContentFolder(journeys)
    folders.push(dir)
    return dir
  }

  afterEach(() => {
    vi.restoreAllMocks()
    folders.splice(0).forEach(removeTempDir)
  })

  describe('one journey that fails to load', () => {
    it('still gives the labels of every other journey', () => {
      const dir = contentFolder({
        good: loadableJourney('good', { optionLabel: 'Affirmative' }),
        broken: brokenJourney('broken')
      })
      vi.spyOn(console, 'warn').mockImplementation(() => {})

      expect(answerLabels(dir)).toEqual({ choice: { yes: 'Affirmative' } })
    })

    it('still finds a page of a journey that loads', () => {
      const dir = contentFolder({
        broken: brokenJourney('broken'),
        good: loadableJourney('good')
      })
      vi.spyOn(console, 'warn').mockImplementation(() => {})

      const found = resolveSummaryPath('/good/choice', dir)

      expect(found.page.id).toBe('choice')
    })

    it('lists only the journeys that load', () => {
      const dir = contentFolder({
        broken: brokenJourney('broken'),
        good: loadableJourney('good')
      })
      vi.spyOn(console, 'warn').mockImplementation(() => {})

      expect(loadableJourneys(dir).map((journey) => journey.id)).toEqual([
        'good'
      ])
      expect(getJourneyIds(dir).sort()).toEqual(['broken', 'good'])
    })

    it('throws the refusal to a caller that asks for that journey', () => {
      const dir = contentFolder({ broken: brokenJourney('broken') })
      vi.spyOn(console, 'warn').mockImplementation(() => {})

      expect(() => loadJourney('broken', { contentDir: dir })).toThrow(
        /Journey 'broken' has \d+ problem/
      )
    })
  })

  describe('the refusal log', () => {
    it('writes one warning however often a refused journey is loaded', () => {
      const dir = contentFolder({ broken: brokenJourney('broken') })
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

      for (let attempt = 0; attempt < 3; attempt++) {
        expect(() => loadJourney('broken', { contentDir: dir })).toThrow()
      }

      expect(warn).toHaveBeenCalledTimes(1)
      const [message, error] = warn.mock.calls[0]
      expect(message).toContain("journey 'broken' refused")
      expect(error.message).toContain("Journey 'broken' has")
    })

    it('writes one more warning once the broken file changes', () => {
      const dir = contentFolder({ broken: brokenJourney('broken') })
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      expect(() => loadJourney('broken', { contentDir: dir })).toThrow()

      const edited = brokenJourney('broken')
      edited.yaml += '# edited\nstart: other\n'
      writeJourney(dir, 'broken', {
        yaml: edited.yaml.replace('start: nowhere', 'start: elsewhere'),
        pages: edited.pages
      })
      expect(() => loadJourney('broken', { contentDir: dir })).toThrow()
      expect(() => loadJourney('broken', { contentDir: dir })).toThrow()

      expect(warn).toHaveBeenCalledTimes(2)
    })
  })

  describe('a condition that cannot be read', () => {
    it('refuses a summary row whose condition has an unknown operator', () => {
      const dir = contentFolder({
        typo: loadableJourney('typo', {
          summaryRowCondition: '{ key: choice, equlas: yes }'
        })
      })
      vi.spyOn(console, 'warn').mockImplementation(() => {})

      expect(() => loadJourney('typo', { contentDir: dir })).toThrow(
        /pages\.summary\.rows\[0\]\.when: unknown operator 'equlas'/
      )
    })

    it('refuses an :::if block whose condition has an unknown operator', () => {
      const journey = loadableJourney('typo')
      journey.pages.start =
        '---\ntype: start\n---\n\n# Start\n\n:::if choice equlas yes\nShown\n:::\n'
      const dir = contentFolder({ typo: journey })
      vi.spyOn(console, 'warn').mockImplementation(() => {})

      expect(() => loadJourney('typo', { contentDir: dir })).toThrow(
        /unknown operator 'equlas'/
      )
    })

    it('loads a journey whose row condition is well formed', () => {
      const dir = contentFolder({
        fine: loadableJourney('fine', {
          summaryRowCondition: '{ key: choice, equals: yes }'
        })
      })

      expect(loadJourney('fine', { contentDir: dir }).id).toBe('fine')
    })
  })

  describe('the layout a page wears', () => {
    const withLayout = (layout) => {
      const journey = loadableJourney('layouts')
      journey.yaml = journey.yaml.replace(
        '  - id: choice\n',
        `  - id: choice\n    layout: ${layout}\n`
      )
      return contentFolder({ layouts: journey })
    }

    it.each(['defra-id', 'defra-account'])(
      'loads a page with the %s layout',
      (layout) => {
        const dir = withLayout(layout)

        expect(
          loadJourney('layouts', { contentDir: dir }).byId.get('choice').layout
        ).toBe(layout)
      }
    )

    it('still refuses an unknown layout', () => {
      const dir = withLayout('no-such-layout')
      vi.spyOn(console, 'warn').mockImplementation(() => {})

      expect(() => loadJourney('layouts', { contentDir: dir })).toThrow(
        /unknown layout 'no-such-layout'/
      )
    })
  })

  describe('the words every page of a journey shares', () => {
    const journeyWithSharedWords = () => {
      const journey = loadableJourney('shared-words')
      journey.yaml = `text:\n  errorSummaryTitle: There is a problem\n  greeting: Hello\n${journey.yaml}`
      journey.pages.choice = journey.pages.choice.replace(
        '---\n',
        '---\ntext:\n  greeting: Welcome\n'
      )
      return contentFolder({ 'shared-words': journey })
    }

    it('gives each page the journey text', () => {
      const dir = journeyWithSharedWords()

      const journey = loadJourney('shared-words', { contentDir: dir })

      expect(journey.byId.get('start').content.text).toEqual({
        errorSummaryTitle: 'There is a problem',
        greeting: 'Hello'
      })
    })

    it('lets a page reword a word the journey shares', () => {
      const dir = journeyWithSharedWords()

      const journey = loadJourney('shared-words', { contentDir: dir })

      expect(journey.byId.get('choice').content.text).toEqual({
        errorSummaryTitle: 'There is a problem',
        greeting: 'Welcome'
      })
    })
  })

  describe('the links a custom page lists', () => {
    it('refuses a link to a page the journey does not have', () => {
      const journey = loadableJourney('linked')
      journey.yaml = journey.yaml.replace(
        '  - id: choice\n',
        '  - id: choice\n    links:\n      - goto: nowhere-page\n        text: Go there\n'
      )
      const dir = contentFolder({ linked: journey })
      vi.spyOn(console, 'warn').mockImplementation(() => {})

      expect(() => loadJourney('linked', { contentDir: dir })).toThrow(
        /pages\.choice\.links\[0\]: unknown page 'nowhere-page'/
      )
    })

    it('builds each link with its page and label', () => {
      const journey = loadableJourney('linked')
      journey.yaml = journey.yaml.replace(
        '  - id: choice\n',
        '  - id: choice\n    links:\n      - goto: summary\n        text: Check\n      - start\n'
      )
      const dir = contentFolder({ linked: journey })

      const page = loadJourney('linked', { contentDir: dir }).byId.get('choice')

      expect(page.links).toEqual([
        { goto: 'summary', text: 'Check' },
        { goto: 'start', text: 'link' }
      ])
    })
  })
})
