import { describe, expect, it } from 'vitest'
import {
  classifyChange,
  engineOwner,
  faultFor,
  sharedContentChanges,
  summarise
} from './ci-check'

const CODEOWNERS = '# Engine paths\napp/lib/journey-engine/ @SamFarrington\n'

describe('ci check', () => {
  describe('which check a change runs', () => {
    it('runs the content check for markdown under content/ alone', () => {
      expect(
        classifyChange([
          'content/apply/pages/start.md',
          'content/shared/one-login/one-login-email.md'
        ])
      ).toBe('content')
    })

    it('runs the full check when a journey.yaml changes', () => {
      expect(
        classifyChange([
          'content/apply/pages/start.md',
          'content/apply/journey.yaml'
        ])
      ).toBe('full')
    })

    it('runs the full check for a path outside content/', () => {
      expect(
        classifyChange(['content/apply/pages/start.md', 'app/routes.js'])
      ).toBe('full')
    })

    it('runs the full check when nothing changed', () => {
      expect(classifyChange([])).toBe('full')
    })
  })

  describe('whose fault a failure is', () => {
    it.each(['loader', 'content-format'])(
      'blames the content when %s fails on a content change',
      (step) => {
        expect(faultFor({ change: 'content', step })).toBe('content')
      }
    )

    it('blames the engine when a spec fails on a content change', () => {
      expect(faultFor({ change: 'content', step: 'smoke' })).toBe('engine')
    })

    it('blames the engine for any failure on a full change', () => {
      expect(faultFor({ change: 'full', step: 'loader' })).toBe('engine')
    })
  })

  describe('the step summary', () => {
    it('names the engine owner on an engine fault', () => {
      const summary = summarise({
        change: 'content',
        outcomes: { 'content-format': 'success', smoke: 'failure' },
        changedPaths: ['content/apply/pages/start.md'],
        codeownersText: CODEOWNERS
      })

      expect(summary).toContain('an engine fault')
      expect(summary).toContain('@SamFarrington')
    })

    it('tells the designer a content fault is theirs to fix', () => {
      const summary = summarise({
        change: 'content',
        outcomes: { 'content-format': 'failure' },
        changedPaths: ['content/apply/pages/start.md'],
        codeownersText: CODEOWNERS
      })

      expect(summary).toContain('a content fault')
      expect(summary).not.toContain('@SamFarrington')
    })

    it('tells the designer a refused journey on a content change is theirs to fix', () => {
      const summary = summarise({
        change: 'content',
        outcomes: { 'content-format': 'success', loader: 'failure' },
        changedPaths: ['content/apply/pages/start.md'],
        codeownersText: CODEOWNERS
      })

      expect(summary).toContain('The loader check failed: a content fault')
      expect(summary).not.toContain('@SamFarrington')
    })

    it('lists every change under content/shared/', () => {
      const summary = summarise({
        change: 'content',
        outcomes: {},
        changedPaths: [
          'content/apply/pages/start.md',
          'content/shared/one-login/one-login-email.md'
        ],
        codeownersText: CODEOWNERS
      })

      expect(summary).toContain('- content/shared/one-login/one-login-email.md')
      expect(summary).not.toContain('- content/apply/pages/start.md')
    })
  })

  it('reads the engine owner from the first rule of CODEOWNERS', () => {
    expect(engineOwner(CODEOWNERS)).toBe('@SamFarrington')
  })

  it('lists only paths under content/shared/', () => {
    expect(
      sharedContentChanges(['content/shared/a.md', 'content/apply/b.md'])
    ).toEqual(['content/shared/a.md'])
  })
})
