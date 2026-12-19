'use strict'

const { createVersionMount, JOURNEY_PATH_PREFIXES } = require('./version-mount')

// "Design release 1 (as built)" mirrors the journey the developers have built
// in the test environment. It starts as a copy of Design release 1 (as
// designed) with its own URL, views and saved data, so it can be changed to
// match the build without touching the original.
const DESIGN_RELEASE_1_BUILT_BASE = '/design-release-1-built'

const {
  middleware,
  mountVersion,
  prefixPath,
  shouldPrefixPath
} = createVersionMount({
  basePath: DESIGN_RELEASE_1_BUILT_BASE,
  sessionKey: '_designRelease1Built',
  versionFlag: '_isDesignRelease1BuiltVersion',
  viewFolder: 'design-release-1-built',
  otherVersionBases: ['/design-release-2.1', '/testing', '/testing3', '/testing4', '/entry', '/cross-journey'],
  // Its own address book, with its own saved addresses, so it can be changed
  // to match the build without touching the other versions
  ownAddressBook: true,
  shareSessionKeys: false,
  setupLocals () {
    return {
      journeyBasePath: DESIGN_RELEASE_1_BUILT_BASE,
      isDesignRelease1BuiltVersion: true,
      serviceNavDashboardHref: DESIGN_RELEASE_1_BUILT_BASE,
      serviceNavAddressBookHref: `${DESIGN_RELEASE_1_BUILT_BASE}/address-book`
    }
  }
})

function mountDesignRelease1BuiltVersion (govukPrototypeKit, sourceRouter) {
  return mountVersion(govukPrototypeKit, sourceRouter)
}

module.exports = {
  DESIGN_RELEASE_1_BUILT_BASE,
  middleware,
  mountDesignRelease1BuiltVersion,
  prefixPath,
  shouldPrefixPath,
  JOURNEY_PATH_PREFIXES
}
