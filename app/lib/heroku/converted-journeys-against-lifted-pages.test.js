import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const { loadJourney } = require('../journey-engine/loader')

const VIEWS = path.join(__dirname, '..', '..', 'views', 'heroku')

const htmlIdsIn = (folder) =>
  fs
    .readdirSync(folder)
    .filter((file) => file.endsWith('.html') && !file.startsWith('_'))
    .map((file) => file.replace(/\.html$/, ''))

const pageIdsOf = (journeyId) =>
  loadJourney(journeyId).pages.map(({ id }) => id)

describe('the lifted pages of every converted Heroku journey, against the journeys that own them', () => {
  it('holds every lifted intro and checker page in the heroku-intro journey', () => {
    expect(pageIdsOf('heroku-intro').sort()).toEqual(
      htmlIdsIn(path.join(VIEWS, 'intro')).sort()
    )
  })

  it('holds the lifted index of versions and the postcode lookup in the heroku-pages journey', () => {
    const liftedIds = htmlIdsIn(VIEWS)

    expect(pageIdsOf('heroku-pages').sort()).toEqual(
      ['index', 'postcode-lookup'].filter((id) => liftedIds.includes(id))
    )
  })

  it('has a lifted page for each page of heroku-first-notification', () => {
    expect(htmlIdsIn(VIEWS)).toEqual(
      expect.arrayContaining(pageIdsOf('heroku-first-notification'))
    )
  })

  it.each([
    'heroku-intro',
    'heroku-pages',
    'heroku-first-notification',
    'cross-journey-dashboard',
    'import-notification',
    'live-animals-research-round-2',
    'germinal-products-research-round-1',
    'first-notification-as-built',
    'live-animals-research-round-1'
  ])('sets the converted layout for every page of %s', (journeyId) => {
    const { pages } = loadJourney(journeyId)

    expect(new Set(pages.map(({ layout }) => layout))).toEqual(
      new Set(['converted-heroku'])
    )
  })
})

describe('the lifted entry pages, against the sign-in-to-dashboard journey', () => {
  const ENTRY_VIEWS = path.join(VIEWS, 'entry')

  const coveredViews = () => {
    const { pages } = loadJourney('sign-in-to-dashboard')
    const templateViews = pages
      .filter(({ template }) => template)
      .map(({ template }) => path.basename(template))
    const pageIds = pages.map(({ id }) => id)
    return [...new Set([...templateViews, ...pageIds, 'sign-in'])].filter(
      (view) => htmlIdsIn(ENTRY_VIEWS).includes(view)
    )
  }
  const stillLiftedViews = () =>
    htmlIdsIn(ENTRY_VIEWS).filter((view) => !coveredViews().includes(view))

  it('names as still lifted no page the journey owns', () => {
    const { pages } = loadJourney('sign-in-to-dashboard')
    const ownedNames = pages.flatMap(({ id, template }) => [
      id,
      ...(template ? [path.basename(template)] : [])
    ])

    stillLiftedViews().forEach((view) => expect(ownedNames).not.toContain(view))
  })

  it('leaves lifted only the entry views the entry version never renders', () => {
    expect(stillLiftedViews().sort()).toEqual([
      'contact-address-for-consignment',
      'permanent-address'
    ])
  })

  it('covers the dashboard and notification action pages the journey adds', () => {
    expect(coveredViews()).toEqual(
      expect.arrayContaining([
        'dashboard-home',
        'dashboard-actions',
        'dashboard-changes',
        'dashboard-inspection',
        'delete-notification',
        'amend-notification'
      ])
    )
  })

  it('has a page for each root view the entry address book renders, none of which the entry folder holds', () => {
    const entryAddressBookViews = [
      'address-book-add',
      'address-book-lookup',
      'address-book-view',
      'find-address',
      'find-address-select'
    ]

    expect(htmlIdsIn(VIEWS)).toEqual(
      expect.arrayContaining(entryAddressBookViews)
    )
    expect(
      htmlIdsIn(ENTRY_VIEWS).filter((view) =>
        entryAddressBookViews.includes(view)
      )
    ).toEqual([])
    expect(pageIdsOf('sign-in-to-dashboard')).toEqual(
      expect.arrayContaining(entryAddressBookViews)
    )
  })
})

describe('the layouts of the sign-in-to-dashboard journey', () => {
  const SIGN_IN_LAYOUTS = [
    'one-login',
    'government-gateway',
    'defra-id',
    'defra-account',
    'email'
  ]

  it('puts every page that is not a shared sign-in page on the converted layout', () => {
    const { pages } = loadJourney('sign-in-to-dashboard')

    expect(
      new Set(
        pages
          .filter(({ layout }) => !SIGN_IN_LAYOUTS.includes(layout))
          .map(({ layout }) => layout)
      )
    ).toEqual(new Set(['converted-heroku']))
  })
})

describe('the lifted cross-journey pages, against the cross-journey-dashboard journey', () => {
  const CROSS_JOURNEY_VIEWS = path.join(VIEWS, 'cross-journey')
  const PAGE_VIEWS = {
    home: 'dashboard-home',
    actions: 'dashboard-actions',
    changes: 'dashboard-changes',
    inspection: 'dashboard-inspection',
    'live-animals': 'dashboard',
    templates: 'dashboard-templates'
  }

  const coveredViews = () => {
    const { pages } = loadJourney('cross-journey-dashboard')
    const namedViews = pages.flatMap(({ id, template }) => [
      id,
      PAGE_VIEWS[id],
      ...(template ? [path.basename(template)] : [])
    ])
    return htmlIdsIn(CROSS_JOURNEY_VIEWS).filter((view) =>
      namedViews.includes(view)
    )
  }

  it('leaves lifted only the cross-journey views the version never renders', () => {
    const covered = coveredViews()

    expect(
      htmlIdsIn(CROSS_JOURNEY_VIEWS)
        .filter((view) => !covered.includes(view))
        .sort()
    ).toEqual([
      'contact-address-for-consignment',
      'permanent-address',
      'transporter-add-commercial-redesign',
      'transporter-add-private-redesign',
      'transporter-delete',
      'transporter-edit',
      'transporter-redesign',
      'transporter-type'
    ])
  })

  it('covers the dashboard and template views the version renders', () => {
    expect(coveredViews()).toEqual(
      expect.arrayContaining([
        'create-template',
        'dashboard-actions',
        'dashboard-changes',
        'dashboard-home',
        'dashboard-inspection',
        'dashboard-templates',
        'dashboard',
        'delete-template',
        'view-template'
      ])
    )
  })

  it('has a page for each root view the address book renders', () => {
    const addressBookViews = [
      'address-book',
      'address-book-add',
      'address-book-lookup',
      'address-book-view',
      'find-address',
      'find-address-select'
    ]

    expect(htmlIdsIn(VIEWS)).toEqual(expect.arrayContaining(addressBookViews))
    expect(pageIdsOf('cross-journey-dashboard')).toEqual(
      expect.arrayContaining(addressBookViews)
    )
  })
})

const NEWEST_VIEWS = path.join(VIEWS, 'design-release-2.1')
const NEWEST_PAGE_VIEWS = {
  transporter: ['transporter', 'transporter-redesign'],
  'transporter-add-private': [
    'transporter-add-private',
    'transporter-add-private-redesign'
  ],
  'transporter-add-commercial': [
    'transporter-add-commercial',
    'transporter-add-commercial-redesign'
  ],
  'change-transporter': ['transporter-edit'],
  'delete-transporter': ['transporter-delete'],
  home: ['dashboard-home'],
  'live-animals': ['dashboard'],
  'germinal-products': ['dashboard'],
  actions: ['dashboard-actions'],
  changes: ['dashboard-changes'],
  inspection: ['dashboard-inspection'],
  templates: ['dashboard-templates'],
  'discard-template': ['delete-template']
}

const newestCoveredViews = () =>
  loadJourney('import-notification').pages.flatMap(({ id }) => [
    id,
    ...(NEWEST_PAGE_VIEWS[id] ?? [])
  ])

describe("the newest version's notification pages, against the import-notification journey", () => {
  const NOTIFICATION_VIEWS = [
    'notification-type',
    'origin-of-the-import',
    'what-are-you-importing',
    'reason-for-import',
    'consignment-details',
    'consignment-gross-weight',
    'animal-identification-details',
    'additional-animal-details',
    'arrival-details',
    'transit-countries',
    'transporter',
    'transporter-redesign',
    'transporter-type',
    'transporter-add',
    'transporter-add-private',
    'transporter-add-private-redesign',
    'transporter-add-commercial',
    'transporter-add-commercial-redesign',
    'transporter-edit',
    'transporter-delete',
    'upload-documents',
    'delete-document',
    'roles-and-addresses',
    'consignment-address-select',
    'consignment-add-address',
    'cph-number',
    'permanent-address-animals',
    'notification-hub',
    'review-notification',
    'declaration',
    'notification-submitted'
  ]

  it('has a lifted view for each notification view the journey converts', () => {
    expect(htmlIdsIn(NEWEST_VIEWS)).toEqual(
      expect.arrayContaining(NOTIFICATION_VIEWS)
    )
  })

  it('serves every notification question page, check answers, submit and confirmation of the version', () => {
    expect(newestCoveredViews()).toEqual(
      expect.arrayContaining(NOTIFICATION_VIEWS)
    )
  })
})

describe("the newest version's pages around the notification, against the import-notification journey", () => {
  it('leaves lifted only the views the version never renders', () => {
    const covered = newestCoveredViews()

    expect(
      htmlIdsIn(NEWEST_VIEWS)
        .filter((view) => !covered.includes(view))
        .sort()
    ).toEqual(['contact-address-for-consignment', 'permanent-address'])
  })

  it('has a page for each root view the address book renders', () => {
    const addressBookViews = [
      'address-book',
      'address-book-add',
      'address-book-lookup',
      'address-book-view',
      'find-address',
      'find-address-select'
    ]

    expect(htmlIdsIn(VIEWS)).toEqual(expect.arrayContaining(addressBookViews))
    expect(pageIdsOf('import-notification')).toEqual(
      expect.arrayContaining(addressBookViews)
    )
  })

  it('leaves only address-book-add-usage of the address book root views unconverted', () => {
    const addressBookTemplate = fs.readFileSync(
      path.join(
        __dirname,
        '..',
        '..',
        'views',
        'includes',
        'converted-heroku',
        'dashboard-pages',
        'address-book.html'
      ),
      'utf8'
    )
    const pageIds = pageIdsOf('import-notification')
    const addressBookServesListDesign = addressBookTemplate.includes(
      'includes/converted-heroku/dashboard-pages/_address-book-list.html'
    )
    const isConverted = (view) =>
      pageIds.includes(view) ||
      (view === 'address-book-combined' && addressBookServesListDesign)

    expect(
      htmlIdsIn(VIEWS)
        .filter((view) => view.startsWith('address-book'))
        .filter((view) => !isConverted(view))
    ).toEqual(['address-book-add-usage'])
  })
})

const PAGES_OF_DASHBOARD_AND_ACTION_VIEWS = {
  dashboard: ['live-animals', 'germinal-products'],
  'dashboard-actions': ['actions'],
  'dashboard-changes': ['changes'],
  'dashboard-inspection': ['inspection'],
  'delete-notification': ['delete-notification'],
  'amend-notification': ['amend-notification'],
  'cancel-amend-notification': ['cancel-amend']
}

const PAGES_OF_TEMPLATE_VIEWS = {
  'dashboard-templates': ['templates'],
  'create-template': ['create-template'],
  'view-template': ['view-template'],
  'delete-template': ['delete-template']
}

const itMapsEachDashboardAndActionViewToAPage = (versionFolder, journeyId) => {
  it('has a lifted view for each dashboard and notification action page the journey converts', () => {
    expect(htmlIdsIn(path.join(VIEWS, versionFolder))).toEqual(
      expect.arrayContaining(Object.keys(PAGES_OF_DASHBOARD_AND_ACTION_VIEWS))
    )
  })

  it('serves a page for each dashboard and notification action view', () => {
    expect(pageIdsOf(journeyId)).toEqual(
      expect.arrayContaining(
        Object.values(PAGES_OF_DASHBOARD_AND_ACTION_VIEWS).flat()
      )
    )
  })

  it('maps every dashboard and notification action view of the version to a page, but the dashboard home', () => {
    const dashboardAndActionViews = htmlIdsIn(
      path.join(VIEWS, versionFolder)
    ).filter(
      (view) =>
        view.startsWith('dashboard') ||
        [
          'delete-notification',
          'amend-notification',
          'cancel-amend-notification'
        ].includes(view)
    )

    expect(
      dashboardAndActionViews.filter(
        (view) =>
          !Object.hasOwn(PAGES_OF_DASHBOARD_AND_ACTION_VIEWS, view) &&
          !Object.hasOwn(PAGES_OF_TEMPLATE_VIEWS, view)
      )
    ).toEqual(['dashboard-home'])
  })
}

const itMapsEachTemplateAndAddressBookViewToAPage = (
  versionFolder,
  journeyId
) => {
  it('serves a page for each template view of the version', () => {
    expect(htmlIdsIn(path.join(VIEWS, versionFolder))).toEqual(
      expect.arrayContaining(Object.keys(PAGES_OF_TEMPLATE_VIEWS))
    )
    expect(pageIdsOf(journeyId)).toEqual(
      expect.arrayContaining(Object.values(PAGES_OF_TEMPLATE_VIEWS).flat())
    )
  })

  it('has a page for each root view the address book renders, and for the version deleting an address', () => {
    const addressBookViews = [
      'address-book',
      'address-book-add',
      'address-book-lookup',
      'address-book-view'
    ]

    expect(htmlIdsIn(VIEWS)).toEqual(expect.arrayContaining(addressBookViews))
    expect(htmlIdsIn(path.join(VIEWS, versionFolder))).toContain(
      'delete-address'
    )
    expect(pageIdsOf(journeyId)).toEqual(
      expect.arrayContaining([...addressBookViews, 'delete-address'])
    )
  })
}

const itLeavesOnlyTheDashboardHomeAndPermanentAddressWithoutAPage = (
  versionFolder,
  journeyId
) => {
  it('leaves only the dashboard home and the permanent address of the version without a page', () => {
    const pagesOfViews = {
      ...PAGES_OF_DASHBOARD_AND_ACTION_VIEWS,
      ...PAGES_OF_TEMPLATE_VIEWS
    }
    const pageIds = pageIdsOf(journeyId)
    const isCovered = (view) =>
      Object.hasOwn(pagesOfViews, view) || pageIds.includes(view)

    expect(
      htmlIdsIn(path.join(VIEWS, versionFolder))
        .filter((view) => !isCovered(view))
        .sort()
    ).toEqual(['dashboard-home', 'permanent-address'])
  })
}

describe('the lifted testing3 notification pages, against the live-animals-research-round-2 journey', () => {
  const NOTIFICATION_VIEWS = [
    'notification-type',
    'origin-of-the-import',
    'what-are-you-importing',
    'reason-for-import',
    'consignment-details',
    'consignment-gross-weight',
    'animal-identification-details',
    'additional-animal-details',
    'arrival-details',
    'transit-countries',
    'transporter',
    'transporter-add',
    'transporter-add-private',
    'transporter-add-commercial',
    'upload-documents',
    'delete-document',
    'roles-and-addresses',
    'consignment-address-select',
    'consignment-add-address',
    'cph-number',
    'permanent-address-animals',
    'notification-hub',
    'review-notification',
    'declaration',
    'notification-submitted'
  ]

  it('has a lifted view for each notification page the journey converts', () => {
    expect(htmlIdsIn(path.join(VIEWS, 'testing3'))).toEqual(
      expect.arrayContaining(NOTIFICATION_VIEWS)
    )
  })

  it('serves each notification page from the notification type to the submitted page, with the overview', () => {
    expect(pageIdsOf('live-animals-research-round-2')).toEqual(
      expect.arrayContaining(NOTIFICATION_VIEWS)
    )
  })

  it('has a page for each root view the version renders to find an address by postcode', () => {
    const findAddressViews = ['find-address', 'find-address-select']

    expect(htmlIdsIn(VIEWS)).toEqual(expect.arrayContaining(findAddressViews))
    expect(pageIdsOf('live-animals-research-round-2')).toEqual(
      expect.arrayContaining(findAddressViews)
    )
  })

  itMapsEachDashboardAndActionViewToAPage(
    'testing3',
    'live-animals-research-round-2'
  )

  itMapsEachTemplateAndAddressBookViewToAPage(
    'testing3',
    'live-animals-research-round-2'
  )

  itLeavesOnlyTheDashboardHomeAndPermanentAddressWithoutAPage(
    'testing3',
    'live-animals-research-round-2'
  )
})

describe('the lifted testing4 notification pages, against the germinal-products-research-round-1 journey', () => {
  const NOTIFICATION_VIEWS = [
    'notification-type',
    'origin-of-the-import',
    'what-are-you-importing',
    'reason-for-import',
    'consignment-details',
    'consignment-gross-weight',
    'animal-identification-details',
    'additional-animal-details',
    'arrival-details',
    'transit-countries',
    'transporter',
    'transporter-add',
    'transporter-add-private',
    'transporter-add-commercial',
    'upload-documents',
    'delete-document',
    'roles-and-addresses',
    'review-notification',
    'declaration',
    'notification-submitted',
    'notification-hub',
    'consignment-address-select',
    'consignment-add-address',
    'cph-number',
    'permanent-address-animals'
  ]
  const FIND_ADDRESS_VIEWS = ['find-address', 'find-address-select']

  it('has a lifted view for each notification page the journey converts', () => {
    expect(htmlIdsIn(path.join(VIEWS, 'testing4'))).toEqual(
      expect.arrayContaining(NOTIFICATION_VIEWS)
    )
  })

  itMapsEachDashboardAndActionViewToAPage(
    'testing4',
    'germinal-products-research-round-1'
  )

  itMapsEachTemplateAndAddressBookViewToAPage(
    'testing4',
    'germinal-products-research-round-1'
  )

  itLeavesOnlyTheDashboardHomeAndPermanentAddressWithoutAPage(
    'testing4',
    'germinal-products-research-round-1'
  )

  it('serves each notification page from the notification type to the submitted page, with the overview, finding an address by postcode, the dashboards, the notification actions, copying as new, the templates and the address book, and no other page', () => {
    expect(pageIdsOf('germinal-products-research-round-1')).toEqual([
      ...NOTIFICATION_VIEWS,
      ...FIND_ADDRESS_VIEWS,
      'germinal-products',
      'live-animals',
      'actions',
      'changes',
      'inspection',
      'delete-notification',
      'amend-notification',
      'cancel-amend',
      'copy-as-new',
      'make-template',
      'cancel-make-template',
      'templates',
      'create-template',
      'save-template',
      'use-template',
      'view-template',
      'change-template-section',
      'delete-template',
      'discard-template',
      'address-book',
      'address-book-add',
      'address-book-lookup',
      'address-book-view',
      'delete-address'
    ])
  })
})

describe('the lifted design-release-1-built pages, against the first-notification-as-built journey', () => {
  const CONVERTED_VIEWS = [
    'origin-of-the-import',
    'what-are-you-importing',
    'reason-for-import',
    'consignment-details',
    'animal-identification-details',
    'additional-animal-details',
    'arrival-details',
    'transit-countries',
    'transporter',
    'transporter-add',
    'transporter-add-private',
    'transporter-add-commercial',
    'upload-documents',
    'roles-and-addresses',
    'consignment-address-select',
    'cph-number',
    'permanent-address-animals',
    'notification-hub',
    'review-notification',
    'declaration',
    'notification-submitted',
    'dashboard',
    'address-book',
    'address-book-add',
    'address-book-lookup',
    'address-book-view',
    'delete-address',
    'postcode-lookup'
  ]
  const versionViews = () =>
    htmlIdsIn(path.join(VIEWS, 'design-release-1-built'))

  it('has a lifted view for each page the journey converts', () => {
    expect(versionViews()).toEqual(expect.arrayContaining(CONVERTED_VIEWS))
  })

  it('serves each page of the version from the origin of the import to the submitted page, with its overview, dashboard, address book and postcode lookup, and no other page', () => {
    expect(pageIdsOf('first-notification-as-built').sort()).toEqual(
      [...CONVERTED_VIEWS].sort()
    )
  })

  it('leaves only the views the version never renders without a page: its find address, select address and usage pages, and its permanent address', () => {
    const pageIds = pageIdsOf('first-notification-as-built')

    expect(versionViews().filter((view) => !pageIds.includes(view))).toEqual([
      'address-book-add-usage',
      'find-address-select',
      'find-address',
      'permanent-address'
    ])
  })
})

describe('the lifted testing pages, against the live-animals-research-round-1 journey', () => {
  const CONVERTED_VIEWS = [
    'origin-of-the-import',
    'what-are-you-importing',
    'reason-for-import',
    'consignment-details',
    'animal-identification-details',
    'additional-animal-details',
    'arrival-details',
    'transit-countries',
    'transporter',
    'transporter-add',
    'transporter-add-private',
    'transporter-add-commercial',
    'upload-documents',
    'roles-and-addresses',
    'consignment-address-select',
    'contact-address-for-consignment',
    'cph-number',
    'permanent-address-animals',
    'notification-hub',
    'review-notification',
    'declaration',
    'notification-submitted',
    'dashboard'
  ]
  const versionViews = () => htmlIdsIn(path.join(VIEWS, 'testing'))

  it('has a lifted view for each page the journey converts', () => {
    expect(versionViews()).toEqual(expect.arrayContaining(CONVERTED_VIEWS))
  })

  it('serves each page of the version from the origin of the import to the submitted page, with its overview and dashboard, and no other page', () => {
    expect(pageIdsOf('live-animals-research-round-1').sort()).toEqual(
      [...CONVERTED_VIEWS].sort()
    )
  })

  it('leaves only the view the version never renders without a page: its permanent address', () => {
    const pageIds = pageIdsOf('live-animals-research-round-1')

    expect(versionViews().filter((view) => !pageIds.includes(view))).toEqual([
      'permanent-address'
    ])
  })
})
