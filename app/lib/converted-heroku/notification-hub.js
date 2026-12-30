const commodities = require('./commodities')
const { saveDraftNotification } = require('./dashboard-notifications')
const { overviewStatusesOf } = require('./notification-completeness')
const { addressOfPage } = require('./journey-pages')
const { isMakingTemplate } = require('./notification-mode')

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
  const makingTemplate = isMakingTemplate(data)
  const shownSections = TASK_SECTIONS.filter(
    ({ id }) =>
      (asksForContactAddress || id !== 'contact') &&
      (!makingTemplate || id !== 'documents')
  )
  const sectionTitleOf = (id) =>
    (makingTemplate && words.template.sectionTitles[id]) ||
    words.sections[id].title
  return shownSections.map(({ id, tasks }) => ({
    title: sectionTitleOf(id),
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

function actionsOf(ctx, dashboardAddressOf) {
  const words = ctx.page.content.text
  const reviewAddress = addressOfPage(ctx.journey, 'review-notification')
  if (isMakingTemplate(ctx.data)) {
    return {
      tasklistHeading: words.template.tasklistHeading,
      primaryAction: { text: words.template.review, href: reviewAddress },
      secondaryAction: {
        text: words.template.returnToTemplates,
        href: addressOfPage(ctx.journey, 'templates')
      }
    }
  }
  return {
    tasklistHeading: words.tasklistHeading,
    primaryAction: { text: words.reviewAndSubmit, href: reviewAddress },
    secondaryAction: {
      text: words.returnToDashboard,
      href: dashboardAddressOf(ctx)
    }
  }
}

/**
 * The notification overview's hooks. Each time the overview is shown it saves
 * the visitor's notification as a draft, unless the mode says it may not be.
 * While a template is being made, the overview leaves out the documents and
 * offers to review the template or return to the templates. A germinal products only notification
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
    load(ctx) {
      saveDraftNotification(ctx)
    },

    get(ctx, model) {
      const { data } = ctx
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
        ...actionsOf(ctx, dashboardAddressOf)
      })
    }
  }
}

module.exports = { notificationHubPageOf }
