const commodities = require('../converted-heroku/commodities')
const { overviewStatusesOf } = require('./notification-completeness')
const { addressOfPage } = require('../converted-heroku/journey-pages')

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

function sectionsOf(ctx) {
  const { data, journey } = ctx
  const words = ctx.page.content.text
  const statuses = overviewStatusesOf(ctx)
  return TASK_SECTIONS.map(({ id, tasks }) => ({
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

const notificationHubPage = {
  get(ctx, model) {
    const { data, journey } = ctx
    Object.assign(model, {
      animalsTotal: String(commodities.totalNumberOfAnimals(data)),
      packagesTotal: String(commodities.totalNumberOfPackages(data)),
      sections: sectionsOf(ctx),
      reviewAddress: addressOfPage(journey, 'review-notification'),
      dashboardAddress: addressOfPage(journey, 'dashboard')
    })
  }
}

module.exports = { notificationHubPage }
