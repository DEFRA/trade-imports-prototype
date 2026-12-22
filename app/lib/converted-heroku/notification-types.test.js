import { describe, expect, it } from 'vitest'

const {
  isNotificationType,
  isGerminalNotificationType,
  notificationTypeOfCategoryLabel,
  searchesLiveAnimals,
  searchesGerminalProducts,
  showsAuthorisationGuidance,
  showsAddTransporterBanner
} = require('./notification-types')

describe('isNotificationType', () => {
  it.each(['live-animals', 'germinal-products'])(
    'is a notification type for %s',
    (value) => {
      expect(isNotificationType(value)).toBe(true)
    }
  )

  it.each(['marine-fish', '', undefined])(
    'is not a notification type for %j',
    (value) => {
      expect(isNotificationType(value)).toBe(false)
    }
  )
})

describe('isGerminalNotificationType', () => {
  it('names germinal products in any case', () => {
    expect(isGerminalNotificationType('GERMINAL Products')).toBe(true)
  })

  it.each(['Live animals', '', undefined])(
    'does not name germinal products for %j',
    (notificationTypeName) => {
      expect(isGerminalNotificationType(notificationTypeName)).toBe(false)
    }
  )
})

describe('notificationTypeOfCategoryLabel', () => {
  it.each([
    ['Germinal products', 'germinal-products'],
    ['Live animals', 'live-animals'],
    [undefined, 'live-animals']
  ])('reads the label %j as %j', (categoryLabel, notificationType) => {
    expect(notificationTypeOfCategoryLabel(categoryLabel)).toBe(
      notificationType
    )
  })
})

describe('searchesGerminalProducts', () => {
  it('searches germinal products for a germinal products notification', () => {
    expect(searchesGerminalProducts('germinal-products')).toBe(true)
  })

  it('does not search germinal products for a live animals notification', () => {
    expect(searchesGerminalProducts('live-animals')).toBe(false)
  })

  it('does not search germinal products for a notification with no type yet', () => {
    expect(searchesGerminalProducts(undefined)).toBe(false)
  })
})

describe('searchesLiveAnimals', () => {
  it('searches live animals for a live animals notification', () => {
    expect(searchesLiveAnimals('live-animals')).toBe(true)
  })

  it('searches live animals for a notification with no type yet', () => {
    expect(searchesLiveAnimals(undefined)).toBe(true)
  })

  it('does not search live animals for a germinal products notification', () => {
    expect(searchesLiveAnimals('germinal-products')).toBe(false)
  })
})

describe('showsAuthorisationGuidance', () => {
  it('shows the guidance for a live animals notification', () => {
    expect(showsAuthorisationGuidance('live-animals')).toBe(true)
  })

  it('shows the guidance for a notification with no type yet', () => {
    expect(showsAuthorisationGuidance(undefined)).toBe(true)
  })

  it('does not show the guidance for a germinal products notification', () => {
    expect(showsAuthorisationGuidance('germinal-products')).toBe(false)
  })

  describe('when it needs live animals chosen as the type', () => {
    const needsChosenLiveAnimals = { needsChosenLiveAnimals: true }

    it('shows the guidance for a live animals notification', () => {
      expect(
        showsAuthorisationGuidance('live-animals', needsChosenLiveAnimals)
      ).toBe(true)
    })

    it('does not show the guidance for a notification with no type yet', () => {
      expect(
        showsAuthorisationGuidance(undefined, needsChosenLiveAnimals)
      ).toBe(false)
    })

    it('does not show the guidance for a germinal products notification', () => {
      expect(
        showsAuthorisationGuidance('germinal-products', needsChosenLiveAnimals)
      ).toBe(false)
    })
  })
})

describe('showsAddTransporterBanner', () => {
  it.each(['live-animals', 'plants-for-planting', undefined])(
    'shows the banner for the type %j',
    (notificationType) => {
      expect(showsAddTransporterBanner(notificationType)).toBe(true)
    }
  )

  it('does not show the banner for a germinal products notification', () => {
    expect(showsAddTransporterBanner('germinal-products')).toBe(false)
  })
})
