import { describe, expect, it } from 'vitest'
import { getJourneyIds, loadJourney } from './loader'

describe('the journeys in content/', () => {
  it.each(getJourneyIds())('%s loads without being refused', (journeyId) => {
    const journey = loadJourney(journeyId)

    expect(journey.pages.length).toBeGreaterThan(0)
  })
})
