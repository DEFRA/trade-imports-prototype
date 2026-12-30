const { readHerokuOnlyData } = require('./heroku-only-data')
const { filled } = require('./filled-text')
const { addressOfPage, wordsOfPage } = require('./journey-pages')
const { trimmed } = require('./posted-values')
const { linkAddressOf } = require('./page-links')
const { requestedValue } = require('./page-subject')
const {
  asksAboutUnweanedAnimals,
  chooseSpecies,
  recordTypeOfChosenSpecies
} = require('./commodities')
const {
  certificationPurposeOptionsOf,
  unweanedOptionsOf
} = require('./additional-animal-details')
const { reviewOf } = require('./review-cards')
const {
  isGerminalNotificationType,
  isNotificationType,
  notificationTypeOfCategoryLabel
} = require('./notification-types')
const {
  TEMPLATE_QUERY_NAME,
  isChangingTemplateSection,
  isMakingTemplate
} = require('./notification-mode')
const { startNotification } = require('./start-notification')
const { snapshotOf } = require('./submission')
const { dayMonthNameYear } = require('./real-date')
const {
  isReferenceInFormat,
  matchDraftReferenceToFormat,
  recordReferenceDrawnBeforeType
} = require('./draft-reference')
const {
  cardOfAnswers,
  saveDraftNotification
} = require('./dashboard-notifications')

const isOfImportType = (template, importType) => {
  if (importType === 'germinal-products') {
    return isGerminalNotificationType(template.categoryLabel)
  }
  return (
    importType === 'live-animals' &&
    !isGerminalNotificationType(template.categoryLabel)
  )
}

const deletedIdsOf = (data) => data.deletedTemplateIds ?? []

const savedTemplatesOf = (data) => data.savedTemplates ?? []

/**
 * Every example template, of every notification type, as its data gives it.
 *
 * @returns {Array<object>}
 */
function exampleTemplates() {
  const templateDataFiles = [
    'dashboard-templates',
    'dashboard-templates-testing3',
    'dashboard-templates-germinal'
  ]
  return templateDataFiles.flatMap(readHerokuOnlyData)
}

function consumeTemplatesBanner(data, { kinds }) {
  const banner = data.templatesBanner
  if (!kinds.includes(banner?.kind)) {
    return undefined
  }
  delete data.templatesBanner
  return banner
}

const isSavedUnderReferenceIn = (template, referenceFormat) =>
  isReferenceInFormat(String(template.reference ?? ''), referenceFormat)

function availableTemplates(data, { referenceFormat } = {}) {
  const savedTemplates = savedTemplatesOf(data)
  const isListedAsExample = (template) =>
    !deletedIdsOf(data).includes(template.id) &&
    !savedTemplates.some(({ id }) => id === template.id)
  const templates = [
    ...savedTemplates,
    ...exampleTemplates().filter(isListedAsExample)
  ]
  return referenceFormat
    ? templates.filter((template) =>
        isSavedUnderReferenceIn(template, referenceFormat)
      )
    : templates
}

const requestedTemplateId = (ctx) => requestedValue(ctx, TEMPLATE_QUERY_NAME)

const templateRequestedBy = (ctx, templateOptions) =>
  availableTemplates(ctx.data, templateOptions).find(
    (template) => template.id === requestedTemplateId(ctx)
  )

const addressOfTemplatePage = (ctx, pageId, template) =>
  addressOfPage(ctx.journey, pageId, { [TEMPLATE_QUERY_NAME]: template.id })

function redirectForUnknownTemplate(ctx) {
  console.warn('Template not found, redirected to the templates', {
    journeyId: ctx.journey.id,
    pageId: ctx.page.id,
    templateId: requestedTemplateId(ctx)
  })
  return { redirect: addressOfPage(ctx.journey, 'templates') }
}

/**
 * The templates page's hooks.
 * @param {object} [options]
 * @param {function(object): ({ id: string, name: string }|undefined)} [options.chosenImportTypeOf] - the import type, given the hook context, that the list is limited to and captioned with
 * @param {function(object): ({ href: string, text: string }|undefined)} [options.changeImportTypeLinkOf] - the link, given the hook context, that changes the import type
 * @param {object} [options.referenceFormat] - a format draft-reference exports; the list holds only the templates saved under a reference in it, and no example templates
 */
const templatesPageOf = ({
  chosenImportTypeOf = () => undefined,
  changeImportTypeLinkOf = () => undefined,
  referenceFormat
} = {}) => ({
  get(ctx, model) {
    const { data, page } = ctx
    const words = page.content.text
    const importType = chosenImportTypeOf(ctx)
    const templates = availableTemplates(data, { referenceFormat })
      .filter(
        (template) => !importType || isOfImportType(template, importType.id)
      )
      .map((template) => ({
        ...template,
        viewHref: addressOfTemplatePage(ctx, 'view-template', template),
        useHref: linkAddressOf(ctx, words.useTemplate, {
          params: { [TEMPLATE_QUERY_NAME]: template.id }
        })
      }))
    const banner = consumeTemplatesBanner(data, {
      kinds: ['saved', 'deleted']
    })
    Object.assign(model, {
      templates,
      typeCaption: importType?.name,
      changeImportType: changeImportTypeLinkOf(ctx),
      successMessage: banner
        ? filled(words[banner.kind], { name: banner.name })
        : null,
      noTemplatesText: filled(words.noTemplates, {
        type: (importType?.name ?? words.notification).toLowerCase()
      }),
      resultsText: filled(words.results, {
        from: templates.length ? 1 : 0,
        to: templates.length,
        total: templates.length
      }),
      sortItems: readHerokuOnlyData('dashboard-notifications').sortItems,
      createTemplateHref: linkAddressOf(ctx, words.createTemplate, {
        query: { new: '1' }
      })
    })
  }
})

function addressAnswersOf(review) {
  const addressSectionNames = [
    'placeOfOrigin',
    'consignor',
    'consignee',
    'importer',
    'placeOfDestination'
  ]
  const place = review.placeOfOrigin
  if (!place?.name) {
    return {}
  }
  return Object.fromEntries(
    addressSectionNames.map((sectionName) => [
      `${sectionName}Address`,
      { name: place.name, addressLines: [...(place.lines ?? [])], country: '' }
    ])
  )
}

function quantityAnswersOf(answers, review) {
  return answers.germinalProductsOnly
    ? {
        germinalQuantity: { ...review.numberOfPackagesBySpecies },
        germinalPackages: { ...review.germinalPackagesBySpecies }
      }
    : {
        numberOfAnimals: { ...review.numberOfAnimalsBySpecies },
        numberOfPackages: { ...review.numberOfPackagesBySpecies }
      }
}

const transporterAnswerOf = (transporter) =>
  transporter && {
    name: transporter.name,
    address: Array.isArray(transporter.address)
      ? transporter.address.join(', ')
      : transporter.address,
    approvalNumber: transporter.approvalNumber,
    type: transporter.type
  }

function withoutNotificationSessionKeys(answers) {
  const notificationSessionKeys = [
    'notificationReference',
    'notificationStatus',
    'transporterTypeFlow',
    'templateBeingMade'
  ]
  return Object.fromEntries(
    Object.entries(answers).filter(
      ([key]) => !notificationSessionKeys.includes(key)
    )
  )
}

function regionOfOriginAnswersOf(code) {
  const regionOfOriginCode = trimmed(code)
  const codeAfterCountryPrefix = regionOfOriginCode
    .split('-')
    .slice(1)
    .join('-')
  return {
    regionOfOriginRequired: regionOfOriginCode ? 'Yes' : 'No',
    regionOfOriginCode: regionOfOriginCode || null,
    regionOfOriginCodeSuffix: regionOfOriginCode
      ? codeAfterCountryPrefix || regionOfOriginCode
      : null
  }
}

function originAnswersOf(review) {
  const internalReference = trimmed(review.internalReferenceNumber)
  return {
    countryOfOrigin: review.countryOfOrigin,
    ...regionOfOriginAnswersOf(review.regionOfOriginCode),
    internalReference:
      internalReference && internalReference.toUpperCase() !== 'N/A'
        ? internalReference
        : null
  }
}

function templateAnswersOf(template, identificationOptions) {
  if (template.answers) {
    const answers = withoutNotificationSessionKeys(
      structuredClone(template.answers)
    )
    return {
      ...answers,
      ...regionOfOriginAnswersOf(answers.regionOfOriginCode)
    }
  }
  const review = template.review ?? {}
  const answers = {}
  chooseSpecies(answers, review.selectedSpecies ?? [], identificationOptions)
  return Object.assign(answers, quantityAnswersOf(answers, review), {
    ...originAnswersOf(review),
    arrivalDateAtPort: review.arrivalDateAtPort,
    grossWeight: review.grossWeight,
    storageTemperature: review.storageTemperature,
    animalIdentifiers: structuredClone(review.animalIdentifiers ?? {}),
    importReason: review.reasonForImport,
    internalMarketPurpose:
      review.reasonForImport === 'Internal market'
        ? review.purposeInTheMarket
        : undefined,
    portOfEntry: review.portOfEntry,
    meansOfTransport: review.meansOfTransport,
    transportIdentification: review.transportIdentification,
    transportDocumentReference: review.transportDocumentReference,
    transitCountries: [...(review.transitCountries ?? [])],
    transporter: transporterAnswerOf(review.transporter),
    cphNumber: review.cphNumber,
    ...addressAnswersOf(review)
  })
}

/**
 * The view template page's hooks.
 * @param {object} reviewOptions - the options reviewOf takes, identificationOptions included
 * @param {object} [templateOptions]
 * @param {object} [templateOptions.referenceFormat] - a format draft-reference exports; only a template saved under a reference in it is shown, and any other redirects to the templates
 */
function viewTemplatePageOf(reviewOptions, templateOptions = {}) {
  return {
    load(ctx) {
      return templateRequestedBy(ctx, templateOptions)
        ? undefined
        : redirectForUnknownTemplate(ctx)
    },

    get(ctx, model) {
      const template = templateRequestedBy(ctx, templateOptions)
      const words = ctx.page.content.text
      const templateReviewContext = {
        ...ctx,
        data: templateAnswersOf(template, reviewOptions.identificationOptions)
      }
      const { sections } = reviewOf(templateReviewContext, {
        ...reviewOptions,
        showsErrors: false,
        includesShipment: false,
        changeAddressOf: (pageId) =>
          linkAddressOf(ctx, words.change, {
            params: { [TEMPLATE_QUERY_NAME]: template.id, section: pageId }
          })
      })
      const banner = consumeTemplatesBanner(ctx.data, { kinds: ['updated'] })
      Object.assign(model, {
        template,
        successMessage: banner
          ? filled(words[banner.kind], { name: banner.name })
          : null,
        dateCreated: template.dateCreated,
        reviewWords: wordsOfPage(ctx.journey, 'review-notification'),
        sections: sections.map((section) => ({
          ...section,
          heading: words.sections[section.id]
        })),
        useHref: linkAddressOf(ctx, words.useTemplate, {
          params: { [TEMPLATE_QUERY_NAME]: template.id }
        }),
        deleteHref: addressOfTemplatePage(ctx, 'delete-template', template),
        backLink: addressOfPage(ctx.journey, 'templates')
      })
    }
  }
}

/**
 * The delete template page's hooks.
 * @param {object} [templateOptions]
 * @param {object} [templateOptions.referenceFormat] - a format draft-reference exports; only a template saved under a reference in it is deleted, and any other redirects to the templates
 */
const deleteTemplatePageOf = (templateOptions = {}) => ({
  load(ctx) {
    return templateRequestedBy(ctx, templateOptions)
      ? undefined
      : redirectForUnknownTemplate(ctx)
  },

  get(ctx, model) {
    const template = templateRequestedBy(ctx, templateOptions)
    Object.assign(model, {
      summaryRows: [
        {
          key: { text: ctx.page.content.text.nameLabel },
          value: { text: template.title }
        }
      ],
      deleteAction: addressOfTemplatePage(ctx, 'delete-template', template),
      backLink: addressOfTemplatePage(ctx, 'view-template', template)
    })
  },

  validate(ctx) {
    const template = templateRequestedBy(ctx, templateOptions)
    return {
      ok: true,
      value: template ? { template } : redirectForUnknownTemplate(ctx)
    }
  },

  process(ctx, { redirect, template }) {
    if (redirect) {
      return { redirect }
    }
    const hasTemplateId = ({ id }) => id === template.id
    const isSaved = savedTemplatesOf(ctx.data).some(hasTemplateId)
    if (isSaved) {
      ctx.data.savedTemplates = savedTemplatesOf(ctx.data).filter(
        (saved) => !hasTemplateId(saved)
      )
    }
    if (exampleTemplates().some(hasTemplateId)) {
      ctx.data.deletedTemplateIds = [...deletedIdsOf(ctx.data), template.id]
    }
    ctx.data.templatesBanner = { kind: 'deleted', name: template.title }
    console.info(
      isSaved ? 'Saved template removed' : 'Example template deleted',
      {
        journeyId: ctx.journey.id,
        pageId: ctx.page.id,
        templateId: template.id
      }
    )
    return { redirect: addressOfPage(ctx.journey, 'templates') }
  }
})

const templatesAddressOf = (ctx) => addressOfPage(ctx.journey, 'templates')

function startTemplate(ctx, { notificationType }) {
  startNotification(ctx.data, {
    sessionKeys: ctx.journey.session,
    notificationType
  })
  ctx.data.templateBeingMade = {}
  const logFields = { journeyId: ctx.journey.id, pageId: ctx.page.id }
  if (notificationType) {
    console.info('Template started with the chosen import type', {
      ...logFields,
      notificationType
    })
    return { redirect: addressOfPage(ctx.journey, ctx.page.id) }
  }
  console.info('Template started', logFields)
  return { redirect: addressOfPage(ctx.journey, 'notification-type') }
}

function redirectForNoTemplateBeingMade(ctx) {
  console.warn('No template is being created, redirected to the templates', {
    journeyId: ctx.journey.id,
    pageId: ctx.page.id
  })
  return { redirect: templatesAddressOf(ctx) }
}

function nameTemplateBeingMade(ctx, { name }) {
  if (!isMakingTemplate(ctx.data)) {
    return redirectForNoTemplateBeingMade(ctx)
  }
  ctx.data.templateBeingMade = { ...ctx.data.templateBeingMade, name }
  console.info('Template named', {
    journeyId: ctx.journey.id,
    pageId: ctx.page.id,
    name
  })
  const madeFromNotification = Boolean(
    ctx.data.templateBeingMade.madeFromReference
  )
  return {
    redirect: addressOfPage(
      ctx.journey,
      madeFromNotification ? 'review-notification' : 'origin-of-the-import'
    )
  }
}

/**
 * The create template page's hooks. With new=1 in the query it starts a
 * template: of the chosen import type, staying on the page, when that type is
 * one a notification can be started with; otherwise it opens the notification
 * type page to ask. A template of the chosen type goes back to the templates.
 * @param {object} [options]
 * @param {function(object): ({ id: string, name: string }|undefined)} [options.chosenImportTypeOf] - the import type, given the hook context, that a new template takes
 */
const createTemplatePageOf = ({
  chosenImportTypeOf = () => undefined
} = {}) => {
  const templateTypeOf = (ctx) => {
    const importTypeId = chosenImportTypeOf(ctx)?.id
    return isNotificationType(importTypeId) ? importTypeId : undefined
  }

  return {
    load(ctx) {
      if (requestedValue(ctx, 'new') !== '1') {
        return undefined
      }
      return startTemplate(ctx, { notificationType: templateTypeOf(ctx) })
    },

    get(ctx, model) {
      const words = ctx.page.content.text
      const makingTemplateFromNotification = Boolean(
        ctx.data.templateBeingMade?.madeFromReference
      )
      Object.assign(model, {
        createAction: linkAddressOf(ctx, words.saveAndContinue),
        makingTemplateFromNotification,
        cancelHref: makingTemplateFromNotification
          ? linkAddressOf(ctx, words.cancelToNotification)
          : templatesAddressOf(ctx)
      })
      if (!makingTemplateFromNotification && templateTypeOf(ctx)) {
        model.backLink = templatesAddressOf(ctx)
      }
    },

    validate(ctx) {
      return { ok: true, value: { name: trimmed(ctx.body.templateName) } }
    },

    process: nameTemplateBeingMade
  }
}

function discardModelOf(ctx) {
  const { name } = ctx.data.templateBeingMade
  const words = ctx.page.content.text
  return {
    summaryRows: [
      {
        key: { text: words.nameLabel },
        value: { text: name || words.unnamedTemplate }
      }
    ],
    deleteAction: addressOfPage(ctx.journey, 'discard-template'),
    backLink: addressOfPage(ctx.journey, 'review-notification')
  }
}

const discardTemplatePage = {
  load(ctx) {
    return isMakingTemplate(ctx.data)
      ? undefined
      : redirectForNoTemplateBeingMade(ctx)
  },

  get(ctx, model) {
    Object.assign(model, discardModelOf(ctx))
  },

  validate() {
    return { ok: true, value: {} }
  },

  process(ctx) {
    if (!isMakingTemplate(ctx.data)) {
      return redirectForNoTemplateBeingMade(ctx)
    }
    const { name, madeFromReference } = ctx.data.templateBeingMade
    startNotification(ctx.data, { sessionKeys: ctx.journey.session })
    ctx.data.templatesBanner = {
      kind: 'deleted',
      name: name || ctx.page.content.text.unnamedTemplateBanner
    }
    console.info('Template being made discarded', {
      journeyId: ctx.journey.id,
      pageId: ctx.page.id,
      name,
      reference: madeFromReference
    })
    return { redirect: templatesAddressOf(ctx) }
  }
}

const savedTemplateNumberOf = ({ id }) =>
  Number(/^saved-(\d+)-/.exec(id)?.[1] ?? 0)

function newSavedTemplateId(data) {
  const takenIds = availableTemplates(data).map(({ id }) => id)
  const savedIdOf = (number) => `saved-${number}-${data.notificationReference}`
  let number =
    Math.max(0, ...savedTemplatesOf(data).map(savedTemplateNumberOf)) + 1
  while (takenIds.includes(savedIdOf(number))) {
    number += 1
  }
  return savedIdOf(number)
}

function templateCardOf(answers, words) {
  const card = cardOfAnswers(answers, words)
  return {
    ...card,
    commodityLabel: card.commodityLabel || words.dashboard.notApplicable,
    consignee: card.consignee ?? words.notAdded,
    consignor: card.consignor ?? words.notAdded
  }
}

function answersKeptByTemplate(data) {
  const answers = withoutNotificationSessionKeys(snapshotOf(data))
  delete answers.arrivalDateAtPort
  return answers
}

function savedTemplateOf(ctx, { now }) {
  const { data } = ctx
  const words = ctx.page.content.text
  const answers = answersKeptByTemplate(data)
  return {
    ...templateCardOf(answers, words),
    id: data.templateBeingMade.replacedTemplateId ?? newSavedTemplateId(data),
    reference: data.notificationReference,
    title: data.templateBeingMade.name || words.untitledTemplate,
    dateCreated: dayMonthNameYear(now),
    answers
  }
}

const saveTemplatePage = {
  load(ctx, { now = new Date() } = {}) {
    if (!isMakingTemplate(ctx.data)) {
      return redirectForNoTemplateBeingMade(ctx)
    }
    const template = savedTemplateOf(ctx, { now })
    const isSectionChange = isChangingTemplateSection(ctx.data)
    startNotification(ctx.data, { sessionKeys: ctx.journey.session })
    ctx.data.savedTemplates = [
      template,
      ...savedTemplatesOf(ctx.data).filter(({ id }) => id !== template.id)
    ]
    ctx.data.templatesBanner = {
      kind: isSectionChange ? 'updated' : 'saved',
      name: template.title
    }
    console.info('Template saved', {
      journeyId: ctx.journey.id,
      pageId: ctx.page.id,
      templateId: template.id
    })
    return {
      redirect: isSectionChange
        ? addressOfTemplatePage(ctx, 'view-template', template)
        : templatesAddressOf(ctx)
    }
  }
}

function certificationPurposeOfTemplate(review, words) {
  const certifiedFor = trimmed(review.certifiedFor)
  const listedPurposes = certificationPurposeOptionsOf(words).map(
    ({ value }) => value
  )
  return listedPurposes.includes(certifiedFor)
    ? certifiedFor
    : 'Further keeping'
}

function unweanedAnswerOfTemplate(answers, review, words) {
  if (!asksAboutUnweanedAnimals(answers)) {
    return null
  }
  const unweanedAnimals = trimmed(review.unweanedAnimals)
  const isListed = unweanedOptionsOf(words).some(
    ({ value }) => value === unweanedAnimals
  )
  return isListed ? unweanedAnimals : 'No'
}

function additionalDetailsAnswersOf(ctx, template, answers) {
  if (template.answers) {
    return {}
  }
  const review = template.review ?? {}
  const words = wordsOfPage(ctx.journey, 'additional-animal-details')
  return {
    certificationPurpose: certificationPurposeOfTemplate(review, words),
    unweanedAnimals: unweanedAnswerOfTemplate(answers, review, words)
  }
}

function startNotificationFromTemplate(ctx, template, reviewOptions) {
  const notificationType = notificationTypeOfCategoryLabel(
    template.categoryLabel
  )
  startNotification(ctx.data, {
    sessionKeys: ctx.journey.session,
    notificationType
  })
  const answers = templateAnswersOf(
    template,
    reviewOptions.identificationOptions
  )
  Object.assign(
    ctx.data,
    answers,
    additionalDetailsAnswersOf(ctx, template, answers),
    { notificationType }
  )
  recordTypeOfChosenSpecies(ctx.data)
}

/**
 * The hooks of the page that starts a draft from the template its template
 * query names, under a new reference, saves it and opens its review.
 * @param {object} reviewOptions - the options reviewOf takes, identificationOptions included
 * @param {object} [templateOptions]
 * @param {object} [templateOptions.referenceFormat] - a format draft-reference exports; only a template saved under a reference in it is used, and the new reference is in it; the GBN format's reference when not given
 */
const useTemplatePageOf = (reviewOptions, templateOptions = {}) => ({
  load(ctx) {
    const template = templateRequestedBy(ctx, templateOptions)
    if (!template) {
      return redirectForUnknownTemplate(ctx)
    }
    startNotificationFromTemplate(ctx, template, reviewOptions)
    matchDraftReferenceToFormat(ctx.data, {
      format: templateOptions.referenceFormat
    })
    recordReferenceDrawnBeforeType(ctx.data, {
      format: templateOptions.referenceFormat
    })
    saveDraftNotification(ctx)
    console.info('Template used', {
      journeyId: ctx.journey.id,
      pageId: ctx.page.id,
      templateId: template.id,
      reference: ctx.data.notificationReference
    })
    return { redirect: addressOfPage(ctx.journey, 'review-notification') }
  }
})

/**
 * The hooks of the page that opens one section of the template its
 * template query names, as a template being made that replaces it when
 * saved. A section its section query does not name opens the view template
 * page.
 * @param {object} reviewOptions - the options reviewOf takes, identificationOptions included
 * @param {object} [templateOptions]
 * @param {object} [templateOptions.referenceFormat] - a format draft-reference exports; only a template saved under a reference in it is opened, and any other redirects to the templates
 */
const changeTemplateSectionPageOf = (reviewOptions, templateOptions = {}) => ({
  load(ctx) {
    const sectionPageIds = [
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
      'roles-and-addresses'
    ]
    const template = templateRequestedBy(ctx, templateOptions)
    if (!template) {
      return redirectForUnknownTemplate(ctx)
    }
    const section = requestedValue(ctx, 'section')
    if (!sectionPageIds.includes(section)) {
      console.warn('Template section not found, redirected to the template', {
        journeyId: ctx.journey.id,
        pageId: ctx.page.id,
        templateId: template.id,
        section
      })
      return { redirect: addressOfTemplatePage(ctx, 'view-template', template) }
    }
    startNotificationFromTemplate(ctx, template, reviewOptions)
    ctx.data.templateBeingMade = {
      name: template.title,
      replacedTemplateId: template.id
    }
    console.info('Template section opened to change', {
      journeyId: ctx.journey.id,
      pageId: ctx.page.id,
      templateId: template.id,
      section
    })
    return { redirect: addressOfPage(ctx.journey, section) }
  }
})

module.exports = {
  changeTemplateSectionPageOf,
  templatesPageOf,
  viewTemplatePageOf,
  createTemplatePageOf,
  deleteTemplatePageOf,
  discardTemplatePage,
  exampleTemplates,
  saveTemplatePage,
  useTemplatePageOf
}
