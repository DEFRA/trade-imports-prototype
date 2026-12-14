'use strict'

const { createVersionMount, JOURNEY_PATH_PREFIXES } = require('./version-mount')

// "Cross-journey dashboard" is a copy of Design release 2 that keeps the home
// page Design release 2 had until 23 November 2026: one dashboard across all
// the import types, with summary cards and a Messages link, and a Summary
// section on each type's dashboard. It has its own URL, views and saved data.
const CROSS_JOURNEY_BASE = '/cross-journey'

const {
  middleware,
  mountVersion,
  prefixPath,
  shouldPrefixPath
} = createVersionMount({
  basePath: CROSS_JOURNEY_BASE,
  sessionKey: '_crossJourney',
  versionFlag: '_isCrossJourneyVersion',
  viewFolder: 'cross-journey',
  otherVersionBases: ['/design-release-2.1', '/testing', '/testing3', '/testing4', '/entry'],
  setupSession (nest) {
    nest._isDesignRelease21Version = true
  },
  setupLocals () {
    return {
      journeyBasePath: CROSS_JOURNEY_BASE,
      isDesignRelease2Version: true,
      isDesignRelease21Version: true,
      isCrossJourneyVersion: true,
      serviceNavDashboardHref: CROSS_JOURNEY_BASE,
      serviceNavServiceHref: `${CROSS_JOURNEY_BASE}/index`,
      serviceNavTemplatesHref: `${CROSS_JOURNEY_BASE}/templates`,
      serviceNavAddressBookHref: `${CROSS_JOURNEY_BASE}/address-book`
    }
  }
})

function mountCrossJourneyVersion (govukPrototypeKit, sourceRouter) {
  return mountVersion(govukPrototypeKit, sourceRouter)
}

module.exports = {
  CROSS_JOURNEY_BASE,
  middleware,
  mountCrossJourneyVersion,
  prefixPath,
  shouldPrefixPath,
  JOURNEY_PATH_PREFIXES
}
