const { readHerokuOnlyData } = require('./heroku-only-data')
const { filled } = require('./filled-text')
const { addressOfPage, wordsOfPage } = require('./journey-pages')
const { trimmed } = require('./posted-values')
const { linkAddressOf } = require('./page-links')
const { requestedValue } = require('./page-subject')
const { chooseSpecies } = require('./commodities')
const { reviewOf } = require('./review-cards')
const { isGerminalNotificationType } = require('./notification-types')

const TEMPLATE_QUERY_NAME = 'template'
const TEMPLATE_DATA_FILES = [
  'dashboard-templates',
  'dashboard-templates-testing3',
  'dashboard-templates-germinal'
]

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

function consumeDeletedTemplateName(data) {
  const deletedName = data.deletedTemplateName
  delete data.deletedTemplateName
  return deletedName
}

const availableTemplates = (data) =>
  TEMPLATE_DATA_FILES.flatMap(readHerokuOnlyData).filter(
    (template) => !deletedIdsOf(data).includes(template.id)
  )

const requestedTemplateId = (ctx) => requestedValue(ctx, TEMPLATE_QUERY_NAME)

const templateRequestedBy = (ctx) =>
  availableTemplates(ctx.data).find(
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
 */
const templatesPageOf = ({
  chosenImportTypeOf = () => undefined,
  changeImportTypeLinkOf = () => undefined
} = {}) => ({
  get(ctx, model) {
    const { data, page } = ctx
    const words = page.content.text
    const importType = chosenImportTypeOf(ctx)
    const templates = availableTemplates(data)
      .filter(
        (template) => !importType || isOfImportType(template, importType.id)
      )
      .map((template) => ({
        ...template,
        viewHref: addressOfTemplatePage(ctx, 'view-template', template),
        useHref: linkAddressOf(ctx, words.useTemplate, {
          params: { templateId: template.id }
        })
      }))
    const deletedName = consumeDeletedTemplateName(data)
    Object.assign(model, {
      templates,
      typeCaption: importType?.name,
      changeImportType: changeImportTypeLinkOf(ctx),
      successMessage: deletedName
        ? filled(words.deleted, { name: deletedName })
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

function templateAnswersOf(template, identificationOptions) {
  const review = template.review ?? {}
  const internalReference = trimmed(review.internalReferenceNumber)
  const answers = {}
  chooseSpecies(answers, review.selectedSpecies ?? [], identificationOptions)
  return Object.assign(answers, quantityAnswersOf(answers, review), {
    countryOfOrigin: review.countryOfOrigin,
    regionOfOriginCode: trimmed(review.regionOfOriginCode),
    internalReference:
      internalReference.toUpperCase() === 'N/A' ? '' : internalReference,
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
 */
function viewTemplatePageOf(reviewOptions) {
  return {
    load(ctx) {
      return templateRequestedBy(ctx)
        ? undefined
        : redirectForUnknownTemplate(ctx)
    },

    get(ctx, model) {
      const template = templateRequestedBy(ctx)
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
            params: { templateId: template.id, section: pageId }
          })
      })
      Object.assign(model, {
        template,
        dateCreated: template.dateCreated,
        reviewWords: wordsOfPage(ctx.journey, 'review-notification'),
        sections: sections.map((section) => ({
          ...section,
          heading: words.sections[section.id]
        })),
        useHref: linkAddressOf(ctx, words.useTemplate, {
          params: { templateId: template.id }
        }),
        deleteHref: addressOfTemplatePage(ctx, 'delete-template', template),
        backLink: addressOfPage(ctx.journey, 'templates')
      })
    }
  }
}

const deleteTemplatePage = {
  load(ctx) {
    return templateRequestedBy(ctx)
      ? undefined
      : redirectForUnknownTemplate(ctx)
  },

  get(ctx, model) {
    const template = templateRequestedBy(ctx)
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
    const template = templateRequestedBy(ctx)
    return {
      ok: true,
      value: template ? { template } : redirectForUnknownTemplate(ctx)
    }
  },

  process(ctx, { redirect, template }) {
    if (redirect) {
      return { redirect }
    }
    ctx.data.deletedTemplateIds = [...deletedIdsOf(ctx.data), template.id]
    ctx.data.deletedTemplateName = template.title
    console.info('Template deleted', {
      journeyId: ctx.journey.id,
      pageId: ctx.page.id,
      templateId: template.id
    })
    return { redirect: addressOfPage(ctx.journey, 'templates') }
  }
}

const createTemplatePage = {
  get(ctx, model) {
    Object.assign(model, {
      createAction: linkAddressOf(ctx, ctx.page.content.text.saveAndContinue),
      cancelHref: addressOfPage(ctx.journey, 'templates')
    })
  }
}

const discardTemplatePage = {
  load(ctx) {
    console.warn('No template is being created, redirected to the templates', {
      journeyId: ctx.journey.id,
      pageId: ctx.page.id
    })
    return { redirect: addressOfPage(ctx.journey, 'templates') }
  }
}

module.exports = {
  TEMPLATE_QUERY_NAME,
  templatesPageOf,
  viewTemplatePageOf,
  createTemplatePage,
  deleteTemplatePage,
  discardTemplatePage
}
