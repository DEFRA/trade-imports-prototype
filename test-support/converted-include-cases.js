const INCLUDES = 'includes/converted-heroku'
const PARTIALS = 'heroku/partials'

const includeOf = (name) => `{% include "${INCLUDES}/${name}.html" %}`
const partialOf = (name) => `{% include "${PARTIALS}/${name}.html" %}`

const cardImport = (folder) =>
  `{% from "${folder}/review-summary-card.html" import reviewCard %}`

const countryItems = [
  { value: '', text: 'Select a country' },
  { value: 'FR', text: 'France', selected: true },
  { value: 'ES', text: 'Spain' }
]

const addressWords = {
  nameOrOrganisation: 'Name or organisation name',
  addressLine1: 'Address line 1',
  addressLine2: 'Address line 2 (optional)',
  townOrCity: 'Town or city',
  county: 'County (optional)',
  postcode: 'Postcode or Zip code',
  country: 'Country',
  email: 'Email address',
  phone: 'Phone number',
  phoneHint: 'For international numbers include the country code'
}

const lookupWords = {
  lookedUpPostcode: 'Postcode',
  changePostcode: 'Change postcode',
  addressFound: 'address found',
  addressesFound: 'addresses found',
  selectAnAddress: 'Select an address',
  continue: 'Continue',
  findAddress: 'Find address',
  enterManually: 'Enter address manually'
}

const addressValues = {
  name: 'Acme Haulage',
  authorisationNumber: 'TA-123',
  addressLine1: '1 Road',
  addressLine2: 'Unit 2',
  townOrCity: 'Town',
  county: 'County',
  postcode: 'AB1 2CD',
  email: 'acme@example.com',
  phone: '01632 960000'
}

const lookupResultItems = [
  { value: 'a-1', text: '1 Road, Town', checked: false },
  { value: 'a-2', text: '2 Road, Town', checked: true }
]

const exitBorderControlPostItems = [{ value: 'a', text: 'Port A' }]

const internalMarketPurposeItems = [
  { value: 'sale', text: 'Sale', checked: true },
  { value: 'gift', text: 'Gift' }
]

const bothContexts = ({ shared, errors, text, textName = 'text', extra }) => ({
  context: {
    ...shared,
    ...(errors && { errors }),
    [textName]: text,
    ...extra
  },
  herokuContext: {
    ...shared,
    ...(errors && { data: { errors } }),
    ...extra
  }
})

const includeCase = ({
  name,
  include,
  template = includeOf(include),
  herokuTemplate = partialOf(include),
  ...rest
}) => ({ name, include, template, herokuTemplate, ...rest })

const commercialCase = (name, extra) =>
  includeCase({
    name: `transporter commercial fields, ${name}`,
    include: 'transporter-add-commercial-fields',
    ...bothContexts({
      shared: {
        formValues: addressValues,
        countryItems,
        commercialTransporterCountry: 'France',
        lookupPostcode: 'AB1 2CD',
        lookupResultItems,
        selectedLookupAddressId: 'a-2'
      },
      errors: {
        transporterCommercialAuthorisationNumber: { text: 'Enter a number' },
        transporterCommercialName: { text: 'Enter a name' },
        addressPostcode: { text: 'Enter a postcode' },
        addressBookLookupAddressId: { text: 'Pick an address from the list' }
      },
      textName: 'transporterFieldText',
      text: {
        authorisationNumber: 'Transporter authorisation number',
        ...addressWords,
        ...lookupWords,
        postcodeLabel: 'Enter a UK postcode',
        postcodeHint: 'For example, BT1 5GS',
        contactHeading: 'Enter contact details'
      },
      extra
    })
  })

const privateCase = (name, extra) =>
  includeCase({
    name: `transporter private fields, ${name}`,
    include: 'transporter-add-private-fields',
    ...bothContexts({
      shared: {
        formValues: addressValues,
        countryItems,
        lookupPostcode: 'AB1 2CD',
        lookupResultItems
      },
      errors: {
        transporterPrivateName: { text: 'Enter a name' },
        addressPostcode: { text: 'Enter a postcode' },
        transporterPrivateEmail: { text: 'Enter an email' }
      },
      textName: 'transporterFieldText',
      text: {
        ...addressWords,
        ...lookupWords,
        postcodeLabel: 'Enter a UK postcode',
        postcodeHint: 'For example, AB12 3CD',
        contactHeading: 'Enter contact details'
      },
      extra
    })
  })

const consignorCardValues = {
  id: 'card-1',
  title: 'Consignor',
  change: { href: '/review/consignor' },
  hasError: true,
  errorMessage: 'Add a consignor',
  rows: [
    { key: 'Name', value: 'Acme' },
    { key: 'Phone', isMissing: true },
    {
      key: 'Address',
      value: { isAddress: true, name: 'Acme', lines: ['1 Road', 'Town'] }
    }
  ],
  permanentAddressSection: {
    title: 'Permanent address',
    rows: [{ key: 'Town', value: 'Paris' }]
  },
  documents: [
    { title: 'Certificate', rows: [{ key: 'Reference', value: 'HC-1' }] }
  ]
}

const dashboardDateRangeValues = {
  idPrefix: 'created-from',
  namePrefix: 'createdFrom',
  legend: 'Date created from'
}

const notificationStatusCase = (name, { converted, heroku, asHerokuMarkup }) =>
  includeCase({
    name: `notification status, ${name}`,
    include: 'notification-status',
    herokuTemplate: `{% set partialMarkup %}${partialOf('notification-status')}{% endset %}{{ partialMarkup | replace('<div class="app-dr2-notification-status', '<div class="app-notification-status app-notification-status--compact') | replace('app-dr2-notification-status', 'app-notification-status') | replace('app-dr2-review-status__tag', 'app-status-tag') | safe }}`,
    context: {
      text: {
        template: 'Template',
        draft: 'Draft',
        amend: 'Amend',
        cancelAmend: 'Cancel amend'
      },
      ...converted
    },
    herokuContext: heroku,
    asHerokuMarkup
  })

const questionPageWords = {
  continue: 'Save and continue',
  saveAndReturn: 'Save and return to overview',
  cancelAndReturn: 'Cancel and return to overview'
}

const formActionsCase = (
  name,
  { formActions, continueOnly = false, herokuData = {} }
) =>
  includeCase({
    name: `form actions, ${name}`,
    include: 'notification-pages/_form-actions',
    herokuTemplate: `{% set journeyFormActionOptions = ${
      continueOnly ? '{ showHub: false, showCancel: false }' : '{}'
    } %}${partialOf('design-release-2.1/journey-form-actions')}`,
    context: {
      content: { text: questionPageWords },
      overviewAddress: '/notification-hub',
      formActions,
      continueOnly
    },
    herokuContext: { data: herokuData }
  })

const templateFormActions = {
  mode: 'template',
  saveAndReturn: 'Save and return to template',
  cancel: 'Cancel and return to template',
  cancelHref: '/review-notification'
}

const formActionsCases = [
  formActionsCase('a notification', {}),
  formActionsCase('a notification on a continue only page', {
    continueOnly: true
  }),
  formActionsCase('a template section', {
    formActions: {
      mode: 'templateSection',
      saveAndReturn: 'Save and return',
      cancel: 'Cancel',
      cancelHref: '/templates/arena-aintree'
    },
    herokuData: {
      isEditingTemplateFromReview: true,
      editingTemplateId: 'arena-aintree'
    }
  }),
  formActionsCase('a template', {
    formActions: templateFormActions,
    herokuData: { isCreatingTemplate: true }
  }),
  formActionsCase('a template on a continue only page', {
    formActions: templateFormActions,
    continueOnly: true,
    herokuData: { isCreatingTemplate: true }
  }),
  formActionsCase('an amend', {
    formActions: {
      mode: 'amend',
      saveAndReturn: 'Save and return',
      returnToOverview: 'Save and return to overview'
    },
    herokuData: { notificationStatus: 'Amend' }
  })
]

const includeCases = [
  ...formActionsCases,
  includeCase({
    name: 'address book manual address fields',
    include: 'address-book-manual-address-fields',
    asHerokuMarkup: (html) =>
      html
        .replace(/\s+data-manual-field="[A-Za-z0-9]+"/g, '')
        .replace(
          /address-book-manual-name-or-organisation/g,
          'address-book-manual-name'
        )
        .replace(
          /addressBookManualNameOrOrganisation/g,
          'addressBookManualName'
        ),
    ...bothContexts({
      shared: {
        manualAddress: {
          nameOrOrganisation: 'Acme',
          addressLine1: '1 Road',
          addressLine2: '',
          townOrCity: 'Town',
          county: '',
          postcode: 'AB1 2CD',
          email: 'acme@example.com',
          phone: '01632 960000'
        },
        countryItems
      },
      errors: {
        addressBookManualEmail: { text: 'Enter an email' },
        addressBookManualCountry: { text: 'Select a country' }
      },
      text: {
        ...addressWords,
        addressHeading: 'Address',
        contactDetailsHeading: 'Contact details'
      }
    })
  }),
  includeCase({
    name: 'animal identification saved animals',
    include: 'animal-identification-saved-animals',
    ...bothContexts({
      shared: {
        panel: {
          speciesId: 'sheep',
          identifierFields: [{ label: 'Ear tag' }, { label: 'Passport' }],
          savedAnimals: [
            {
              label: 'Lamb 1',
              index: 0,
              identifierValues: [{ value: 'UK123' }, { value: 'GB-9' }]
            }
          ]
        }
      },
      textName: 'savedAnimalsText',
      text: { animal: 'Animal', remove: 'Remove' }
    })
  }),
  includeCase({
    name: 'arrival date picker with an error',
    include: 'arrival-date-picker',
    context: {
      arrivalDate: '27/3/2026',
      arrivalDateMinDate: '1/1/2026',
      arrivalDateMaxDate: '1/1/2027',
      error: { text: 'Enter an arrival date' },
      text: {
        label: 'Arrival date at port of entry',
        hint: 'The expected date of arrival at the port of entry. For example, 27/3/2026'
      }
    },
    herokuContext: {
      arrivalDateMinDate: '1/1/2026',
      arrivalDateMaxDate: '1/1/2027',
      data: {
        arrivalDateAtPort: '27/3/2026',
        errors: { arrivalDateAtPort: { text: 'Enter an arrival date' } }
      }
    }
  }),
  includeCase({
    name: 'arrival date picker without an error',
    include: 'arrival-date-picker',
    context: {
      arrivalDateMinDate: '1/1/2026',
      arrivalDateMaxDate: '1/1/2027',
      text: {
        label: 'Arrival date at port of entry',
        hint: 'The expected date of arrival at the port of entry. For example, 27/3/2026'
      }
    },
    herokuContext: {
      arrivalDateMinDate: '1/1/2026',
      arrivalDateMaxDate: '1/1/2027',
      data: {}
    }
  }),
  includeCase({
    name: 'cph number input',
    include: 'cph-number-input',
    context: {
      cphNumberParts: { county: '12', parish: '345', holding: '6789' },
      error: { text: 'Enter the number' },
      text: {
        legend: 'CPH number',
        hint: 'For example 12/345/6789',
        county: 'County',
        parish: 'Parish',
        holding: 'Holding number'
      }
    },
    herokuContext: {
      cphNumberParts: { county: '12', parish: '345', holding: '6789' },
      data: { errors: { cphNumber: { text: 'Enter the number' } } }
    }
  }),
  includeCase({
    name: 'dashboard date range input',
    include: 'dashboard-date-range-input',
    context: {
      ...dashboardDateRangeValues,
      text: {
        day: 'Day',
        month: 'Month',
        year: 'Year',
        chooseDateFor: 'Choose date for'
      }
    },
    herokuContext: dashboardDateRangeValues
  }),
  includeCase({
    name: 'internal market purpose select with an error',
    include: 'internal-market-purpose-select',
    context: {
      internalMarketPurposeItems,
      error: { text: 'Select a purpose' },
      text: { legend: 'Purpose in the internal market' }
    },
    herokuContext: {
      internalMarketPurposeItems,
      data: {
        errors: { internalMarketPurpose: { text: 'Select a purpose' } }
      }
    }
  }),
  notificationStatusCase('a draft in the standard style', {
    converted: {
      statusModel: { text: 'Draft', kind: 'draft', reference: 'GBN-AG-1' },
      statusStyle: 'standard'
    },
    heroku: { notificationReference: 'GBN-AG-1' }
  }),
  notificationStatusCase('a submitted notification in the standard style', {
    converted: {
      statusModel: {
        text: 'Submitted',
        kind: 'notification',
        reference: 'GBN-AG-1'
      },
      statusStyle: 'standard'
    },
    heroku: {
      notificationReference: 'GBN-AG-1',
      data: { notificationStatus: 'Submitted' }
    }
  }),
  notificationStatusCase('a template in the standard style', {
    converted: {
      statusModel: {
        text: 'Template',
        kind: 'template',
        reference: 'My template'
      },
      statusStyle: 'standard'
    },
    heroku: { data: { isCreatingTemplate: true, templateName: 'My template' } }
  }),
  notificationStatusCase('a submitted notification in the compact style', {
    converted: {
      statusModel: {
        text: 'Action needed',
        kind: 'notification',
        reference: 'GBN-AG-2'
      },
      statusStyle: 'compact'
    },
    heroku: {
      isDesignRelease2Version: true,
      notificationReference: 'GBN-AG-2',
      data: { notificationStatus: 'Action needed' }
    }
  }),
  notificationStatusCase(
    'a record header status, its tag styled by the modifier given',
    {
      converted: {
        statusModel: { text: 'Submitted', kind: 'notification', reference: '' },
        statusTagModifier: 'action-required',
        statusStyle: 'compact'
      },
      heroku: {
        isDesignRelease2Version: true,
        notificationReference: '',
        data: { notificationStatus: 'Submitted' }
      },
      asHerokuMarkup: (html) =>
        html.replace(
          'app-status-tag--action-required',
          'app-status-tag--submitted'
        )
    }
  ),
  notificationStatusCase(
    'an amend with a cancel link that opens the cancel dialog',
    {
      converted: {
        statusModel: {
          text: 'Amend',
          kind: 'amend',
          reference: 'GBN-AG-3',
          cancelAmendHref:
            '/testing3/notifications/cancel-amend?returnTo=%2Ftesting3%2Freview'
        },
        statusStyle: 'compact'
      },
      heroku: {
        isDesignRelease2Version: true,
        isTesting3Version: true,
        journeyBasePath: '/testing3',
        currentPath: '/testing3/review',
        notificationReference: 'GBN-AG-3',
        data: { notificationStatus: 'Amend' }
      },
      asHerokuMarkup: (html) =>
        html.replace(' data-dialog-open="cancel-amend-dialog"', '')
    }
  ),
  includeCase({
    name: 'permanent address new address fields',
    include: 'permanent-address-new-address-fields',
    ...bothContexts({
      shared: { animalKey: 'sheep:1', values: addressValues },
      errors: {
        'permanentAddressDetails-sheep-1-name': { text: 'Enter a name' },
        'permanentAddressDetails-sheep-1-phone': { text: 'Enter a phone' }
      },
      text: {
        name: addressWords.nameOrOrganisation,
        addressLine1: addressWords.addressLine1,
        addressLine2: addressWords.addressLine2,
        townOrCity: addressWords.townOrCity,
        county: addressWords.county,
        postcode: addressWords.postcode,
        email: addressWords.email,
        phone: addressWords.phone,
        phoneHint: addressWords.phoneHint
      }
    })
  }),
  includeCase({
    name: 'region of origin code input with an error',
    include: 'region-of-origin-code-input',
    context: {
      regionOfOriginCodePrefix: 'FR-',
      regionOfOriginCodeSuffix: '01',
      error: { text: 'Enter a code' },
      text: {
        label: 'Enter the region of origin code',
        hint: 'Enter up to 5 characters.',
        errorPrefix: 'Error:'
      }
    },
    herokuContext: {
      regionOfOriginCodePrefix: 'FR-',
      regionOfOriginCodeSuffix: '01',
      data: { errors: { regionOfOriginCodeSuffix: { text: 'Enter a code' } } }
    }
  }),
  includeCase({
    name: 'region of origin code input without an error',
    include: 'region-of-origin-code-input',
    context: {
      regionOfOriginCodePrefix: 'FR-',
      text: {
        label: 'Enter the region of origin code',
        hint: 'Enter up to 5 characters.'
      }
    },
    herokuContext: { regionOfOriginCodePrefix: 'FR-', data: {} }
  }),
  includeCase({
    name: 'review summary card',
    template: `${cardImport(INCLUDES)}{{ reviewCard(card, text) }}`,
    herokuTemplate: `${cardImport(PARTIALS)}{{ reviewCard(card) }}`,
    context: {
      card: consignorCardValues,
      text: { change: 'Change', error: 'Error:', missing: 'Missing' }
    },
    herokuContext: {
      card: {
        ...consignorCardValues,
        changeHref: consignorCardValues.change.href
      }
    }
  }),
  includeCase({
    name: 'temporary admission horses select with errors',
    include: 'temporary-admission-horses-select',
    context: {
      temporaryAdmissionExitDate: '1/5/2026',
      exitDateError: { text: 'Enter an exit date' },
      portOfExitError: { text: 'Select a port' },
      exitBorderControlPostItems,
      text: {
        exitDateLabel: 'Exit date',
        exitDateHint: 'For example, 27/3/2026',
        portOfExit: 'Port of exit'
      }
    },
    herokuContext: {
      exitBorderControlPostItems,
      data: {
        temporaryAdmissionExitDate: '1/5/2026',
        errors: {
          temporaryAdmissionExitDate: { text: 'Enter an exit date' },
          temporaryAdmissionPortOfExit: { text: 'Select a port' }
        }
      }
    }
  }),
  includeCase({
    name: 'transhipment destination country select',
    include: 'transhipment-destination-country-select',
    context: {
      destinationCountryItems: countryItems,
      error: { text: 'Select a country' },
      text: { destinationCountry: 'Destination country' }
    },
    herokuContext: {
      destinationCountryItems: countryItems,
      data: {
        errors: { transhipmentDestinationCountry: { text: 'Select a country' } }
      }
    }
  }),
  includeCase({
    name: 'transit options select',
    include: 'transit-options-select',
    context: {
      exitBorderControlPostItems,
      destinationCountryItems: countryItems,
      portOfExitError: { text: 'Select a port' },
      destinationCountryError: { text: 'Select a country' },
      text: {
        portOfExit: 'Port of exit',
        destinationCountry: 'Destination country'
      }
    },
    herokuContext: {
      exitBorderControlPostItems,
      destinationCountryItems: countryItems,
      data: {
        errors: {
          transitExitBorderControlPost: { text: 'Select a port' },
          transitDestinationCountry: { text: 'Select a country' }
        }
      }
    }
  }),
  includeCase({
    name: 'transporter authorisation banner',
    include: 'transporter-authorisation-banner',
    context: {
      authorisationBanner: {
        title: 'Important',
        heading: 'Help with transporter authorisation',
        intro:
          'Your transporter must hold a valid transporter authorisation, issued by DAERA or APHA in the UK if they are:',
        conditions: [
          'transporting any live vertebrate animals in, to, from or through Great Britain (GB)',
          'travelling on journeys of over 65 km',
          'transporting as part of an economic (commercial) activity'
        ],
        guidanceLinkText:
          'Find out how to transport animals in connection with an economic activity (opens in a new tab)',
        daeraDocuments: 'Documents issued by DAERA are valid for use in GB.',
        euDocuments:
          'Documents issued in any EU member state are not valid for use in GB.'
      }
    },
    herokuContext: {}
  }),
  commercialCase('details without the lookup', { showAddressLookup: false }),
  commercialCase('the transporter step of the lookup', {
    showAddressLookup: true,
    lookupStep: 'transporter'
  }),
  commercialCase('the postcode step of the lookup', {
    showAddressLookup: true,
    lookupStep: 'postcode'
  }),
  commercialCase('the results step of the lookup', {
    showAddressLookup: true,
    lookupStep: 'results'
  }),
  commercialCase('the details step of the lookup', {
    showAddressLookup: true,
    lookupStep: 'details'
  }),
  commercialCase('the results step with one address', {
    showAddressLookup: true,
    lookupStep: 'results',
    lookupResultItems: [{ value: 'a-1', text: '1 Road, Town', checked: false }]
  }),
  privateCase('details without the lookup', { showAddressLookup: false }),
  privateCase('the postcode step of the lookup', {
    showAddressLookup: true,
    lookupStep: 'postcode'
  }),
  privateCase('the results step of the lookup', {
    showAddressLookup: true,
    lookupStep: 'results'
  }),
  privateCase('the details step of the lookup', {
    showAddressLookup: true,
    lookupStep: 'details'
  }),
  privateCase('the results step with one address', {
    showAddressLookup: true,
    lookupStep: 'results',
    lookupResultItems: [{ value: 'a-1', text: '1 Road, Town', checked: false }]
  })
]

/**
 * The view context of a converted notification page while a notification is
 * amended: the amended notification in the session, the notification status
 * words with the cancel amend dialog's, any other page words given, and the
 * cancel amend address and whether it opens its own page.
 * @param {{cancelAmendHref: string, cancelAmendOpensPage?: boolean, text?: object}} options
 * @returns {object}
 */
const amendingViewContextOf = ({
  cancelAmendHref,
  cancelAmendOpensPage = false,
  text = {}
}) => ({
  data: {
    notificationReference: 'GBN-AG-26-AMEND1',
    amendedNotificationReference: 'GBN-AG-26-AMEND1'
  },
  content: {
    text: {
      notificationStatus: {
        template: 'Template',
        draft: 'Draft',
        amend: 'Amend',
        cancelAmend: 'Cancel amend',
        cancelAmendDialog: {
          heading: 'Dialog heading',
          confirm: 'Yes, cancel',
          back: 'No, go back'
        }
      },
      notificationTypeNames: {},
      ...text
    }
  },
  cancelAmendHref,
  cancelAmendOpensPage
})

const buildDifferencesNoteWords = {
  tag: 'Note tag',
  heading: 'Note heading',
  built: 'Built label',
  designed: 'Designed label',
  builtAsDesigned: 'Built as designed words',
  summary: 'Note summary ({count})'
}

const twoBuildDifferences = [
  { what: 'First what', built: 'First built', designed: 'First designed' },
  { what: 'Second what', built: 'Second built', designed: 'Second designed' }
]

/**
 * The page text of a converted page that declares how it was built
 * differently: the note's words, and the page's list of differences when one
 * is given.
 * @param {Array<{what: string, built: string, designed: string}>} [differences]
 * @returns {object}
 */
const buildDifferencesPageTextOf = (differences) => ({
  buildDifferencesNote: buildDifferencesNoteWords,
  ...(differences ? { buildDifferences: differences } : {})
})

module.exports = {
  amendingViewContextOf,
  buildDifferencesNoteWords,
  buildDifferencesPageTextOf,
  includeCases,
  twoBuildDifferences
}
