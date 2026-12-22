const commodities = require('./commodities')
const { overviewStatusesOf } = require('./notification-completeness')
const { addressOfPage } = require('./journey-pages')

const TASK_SECTIONS = Object.freeze([
  {
    id: 'about',
    tasks: [
      { id: 'origin', pageId: 'origin-of-the-import', statusKey: 'origin' },
      {
        id: 'commodity',
        pageId: 'what-are-you-importing',
        statusKey: 'commodity'
      },
      {
        id: 'importReason',
        pageId: 'reason-for-import',
        statusKey: 'importReason'
      }
    ]
  },
  {
    id: 'goods',
    tasks: [
      {
        id: 'consignmentDetails',
        pageId: 'consignment-details',
        statusKey: 'consignmentDetails'
      },
      {
        id: 'identification',
        pageId: 'animal-identification-details',
        statusKey: 'identification',
        isShownFor: commodities.needsAnimalIdentification
      },
      {
        id: 'additionalDetails',
        pageId: 'additional-animal-details',
        statusKey: 'additionalDetails'
      }
    ]
  },
  {
    id: 'transport',
    tasks: [
      { id: 'arrival', pageId: 'arrival-details', statusKey: 'arrival' },
      {
        id: 'transitCountries',
        pageId: 'transit-countries',
        statusKey: 'transitCountries',
        isShownFor: (data) => Boolean(data.needsTransitCountries)
      },
      { id: 'transporter', pageId: 'transporter', statusKey: 'transporter' }
    ]
  },
  {
    id: 'documents',
    tasks: [
      {
        id: 'uploadDocuments',
        pageId: 'upload-documents',
        statusKey: 'uploadedDocuments'
      }
    ]
  },
  {
    id: 'addresses',
    tasks: [
      {
        id: 'rolesAndAddresses',
        pageId: 'roles-and-addresses',
        statusKey: 'addresses'
      }
    ]
  },
  {
    id: 'contact',
    tasks: [
      {
        id: 'contactAddress',
        pageId: 'contact-address-for-consignment',
        statusKey: 'contactAddress'
      }
    ]
  }
])

const statusTagOf = (isComplete, words) =>
  isComplete
    ? { text: words.status.complete, class: 'govuk-tag--green' }
    : { text: words.status.todo, class: 'govuk-tag--blue' }

function sectionsOf(ctx, { asksForContactAddress, identificationOptions }) {
  const { data, journey } = ctx
  const words = ctx.page.content.text
  const statuses = overviewStatusesOf(ctx, {
    asksForContactAddress,
    identificationOptions
  })
  const shownSections = TASK_SECTIONS.filter(
    ({ id }) => asksForContactAddress || id !== 'contact'
  )
  return shownSections.map(({ id, tasks }) => ({
    title: words.sections[id].title,
    items: tasks
      .filter(({ isShownFor }) => !isShownFor || isShownFor(data))
      .map((task) => ({
        text: words.sections[id].tasks[task.id],
        hint: words.hints[task.id],
        href: addressOfPage(journey, task.pageId),
        status: statusTagOf(statuses[task.statusKey], words)
      }))
  }))
}

/**
 * The notification overview's hooks. A germinal products only notification
 * shows the quantity summary in place of the animals summary, and the
 * germinal packages in its packages summary, when the page file has the
 * quantity summary's words.
 * @param {object} options
 * @param {(ctx: object) => string} options.dashboardAddressOf The address of the dashboard the visitor returns to.
 * @param {boolean} options.asksForContactAddress Whether the overview lists the contact address task.
 * @param {object} [options.identificationOptions] The options the journey names species and chooses identification fields with.
 */
function notificationHubPageOf({
  dashboardAddressOf,
  asksForContactAddress,
  identificationOptions
}) {
  return {
    get(ctx, model) {
      const { data, journey } = ctx
      const showsQuantitySummary =
        Boolean(ctx.page.content.text.commodities.quantity) &&
        commodities.hasGerminalProductsOnly(data)
      Object.assign(model, {
        showsQuantitySummary,
        animalsTotal: String(commodities.totalNumberOfAnimals(data)),
        quantityTotal: String(commodities.totalGerminalQuantity(data)),
        packagesTotal: String(
          showsQuantitySummary
            ? commodities.totalGerminalPackages(data)
            : commodities.totalNumberOfPackages(data)
        ),
        sections: sectionsOf(ctx, {
          asksForContactAddress,
          identificationOptions
        }),
        reviewAddress: addressOfPage(journey, 'review-notification'),
        dashboardAddress: dashboardAddressOf(ctx)
      })
    }
  }
}

module.exports = { notificationHubPageOf }
