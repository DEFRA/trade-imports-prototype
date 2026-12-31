import { afterEach, describe, expect, it } from 'vitest'

const { loadJourney } = require('./loader')
const { signedInPages } = require('./flow')
const {
  trackTempDirs,
  writeContentFolder
} = require('../../../test-support/content-folder')

describe('the pages a signed-in user reaches in sign-in-to-dashboard', () => {
  it('include every layout variant of the import type choice', () => {
    const journey = loadJourney('sign-in-to-dashboard')
    const signedIn = signedInPages(journey)
    const choiceVariants = journey.pages
      .filter((page) => page.template === 'sign-in-to-dashboard/choose-links')
      .map((page) => page.id)

    expect(choiceVariants).toEqual([
      'choose',
      'choose-2',
      'choose-3',
      'choose-4',
      'choose-5',
      'choose-6'
    ])
    expect(choiceVariants.filter((pageId) => !signedIn.has(pageId))).toEqual([])
  })
})

describe('the pages a signed-in user reaches', () => {
  const { track, removeAll } = trackTempDirs()
  afterEach(removeAll)

  const contentPage = (heading) => `---\ntype: content\n---\n\n# ${heading}\n`
  const loadSignInJourney = (preview) => {
    const contentDir = writeContentFolder({
      'sign-in': {
        yaml: `id: sign-in
name: sign-in
start: email
preview:
${preview}
pages:
  - id: email
    next: dashboard
  - id: dashboard
    next: sign-out
  - id: sign-out
    next: email
`,
        pages: {
          email: contentPage('Email'),
          dashboard: contentPage('Dashboard'),
          'sign-out': contentPage('Signed out')
        }
      }
    })
    track(contentDir)
    return loadJourney('sign-in', { contentDir })
  }

  it('leave out the page a signed-out user signs in from again', () => {
    const journey = loadSignInJourney(
      '  signedInFrom: [dashboard]\n  signedOutAt: [email]'
    )

    expect([...signedInPages(journey)]).toEqual(['dashboard', 'sign-out'])
  })

  it('include every page onwards without signedOutAt', () => {
    const journey = loadSignInJourney('  signedInFrom: [dashboard]')

    expect([...signedInPages(journey)]).toEqual([
      'dashboard',
      'sign-out',
      'email'
    ])
  })

  it('refuse a signedOutAt page the journey does not have', () => {
    expect(() =>
      loadSignInJourney('  signedInFrom: [dashboard]\n  signedOutAt: [missing]')
    ).toThrow("preview.signedOutAt: unknown page 'missing'")
  })
})
