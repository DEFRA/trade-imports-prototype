import { describe, expect, it } from 'vitest'

const { loadJourney } = require('./loader')
const { signedInPages } = require('./flow')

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
