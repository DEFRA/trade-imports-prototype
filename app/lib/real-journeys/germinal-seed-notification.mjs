import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const { readRegistry, keptExampleNotificationOf } = createRequire(
  import.meta.url
)('./registry.js')

const SET_BASE = '/germinal-products'
const HTTP_FOUND = 302
const HTTP_OK = 200

const { values } = JSON.parse(
  readFileSync(
    keptExampleNotificationOf(readRegistry(), 'animals', 'germinal-products'),
    'utf8'
  )
)

const NOTIFICATIONS_PATH = `${SET_BASE}/notifications`
const pagePath = (journeyId, slug) =>
  `${NOTIFICATIONS_PATH}/${journeyId}/${slug}`

const DOCUMENTS_SLUG = 'accompanying-documents'

export const SEED_SHAPES = {
  draft: {},
  submitted: { document: values.documents[0], submit: true }
}

const firstOption = (name) => (page) => {
  const value = page.dom
    .querySelector(`input[name="${name}"]`)
    ?.getAttribute('value')
  if (!value) {
    throw new Error(`No "${name}" option on ${page.heading || 'the page'}`)
  }
  return { [name]: value }
}

const arrivalDate = () => {
  const arrival = new Date()
  arrival.setUTCMonth(arrival.getUTCMonth() + 1)
  return `${arrival.getUTCDate()}/${arrival.getUTCMonth() + 1}/${arrival.getUTCFullYear()}`
}

const errorsOn = (page) =>
  [...page.dom.querySelectorAll('.govuk-error-summary li')]
    .map((item) => item.textContent.trim())
    .join('; ')

const postPage = async (client, journeyId, slug, fieldsOf, expectedStatus) => {
  const path = pagePath(journeyId, slug)
  const page = await client.document(path)
  if (page.status !== HTTP_OK) {
    throw new Error(`Seed step ${slug} did not render (${page.status})`)
  }
  const fields = typeof fieldsOf === 'function' ? fieldsOf(page) : fieldsOf
  const posted = await client.submit(path, fields, page.crumb)
  if (posted.status !== expectedStatus) {
    throw new Error(
      `Seed step ${slug} was rejected (${posted.status}): ${errorsOn(posted)}`
    )
  }
  return posted
}

const answerCommodities = async (client, journeyId) => {
  const searched = await postPage(
    client,
    journeyId,
    'commodities',
    { commoditySearch: values.commoditySearch, action: 'search' },
    HTTP_OK
  )
  await postPage(
    client,
    journeyId,
    'commodities',
    firstOption('species')(searched),
    HTTP_FOUND
  )
}

const uploadDocument = async (client, journeyId, document) => {
  const documentsPath = pagePath(journeyId, DOCUMENTS_SLUG)
  const page = await client.document(documentsPath)
  const uploadPath = page.dom
    .querySelector('[formaction^="/stub-upload-and-scan/"]')
    ?.getAttribute('formaction')
  if (!uploadPath) {
    throw new Error('No upload path on the documents page')
  }
  const { filename, ...fields } = document
  const form = new FormData()
  for (const [name, value] of Object.entries({ ...fields, action: 'add' })) {
    form.append(name, value)
  }
  form.append(
    'file',
    new Blob(['%PDF-1.4 seeded document'], { type: 'application/pdf' }),
    filename
  )
  const uploaded = await fetch(new URL(uploadPath, client.baseUrl), {
    method: 'POST',
    body: form,
    redirect: 'manual'
  })
  const returnTo = uploaded.headers.get('location')
  if (uploaded.status !== HTTP_FOUND || !returnTo) {
    throw new Error(`The document upload was refused (${uploaded.status})`)
  }
  const returned = await client.document(returnTo)
  if (returned.status !== HTTP_FOUND) {
    throw new Error(
      `The uploaded document was not taken on (${returned.status}): ${errorsOn(returned)}`
    )
  }
}

export const createNotification = async (client) => {
  const dashboard = await client.document(SET_BASE)
  if (dashboard.status !== HTTP_OK) {
    throw new Error(
      `Dashboard did not render (${dashboard.status}) before creating a notification`
    )
  }
  const created = await client.submit(NOTIFICATIONS_PATH, {}, dashboard.crumb)
  const prefix = `${NOTIFICATIONS_PATH}/`
  const journeyId = created.location?.startsWith(prefix)
    ? created.location.slice(prefix.length).split(/[/?#]/)[0]
    : ''
  if (created.status !== HTTP_FOUND || !journeyId) {
    throw new Error(
      `Could not create a notification (status ${created.status}, location ${created.location})`
    )
  }
  return journeyId
}

export const fillNotification = async (client, journeyId, shape) => {
  const step = (slug, fields) =>
    postPage(client, journeyId, slug, fields, HTTP_FOUND)
  await step('origin', {
    countryOfOrigin: values.countryOfOrigin,
    regionOfOriginCodeRequirement: values.regionOfOriginCodeRequirement
  })
  await answerCommodities(client, journeyId)
  await step('import-reason', {
    reasonForImport: values.reasonForImport,
    purposeInInternalMarket: values.purposeInInternalMarket
  })
  await step('consignment-details', { 'quantity-0': values.quantity })
  await step('commodities/identification', {
    'donorNameOrId-0': values.donorNameOrId
  })
  await step('port-of-entry', {
    arrivalDateAtPort: arrivalDate(),
    portOfEntry: values.portOfEntry,
    meansOfTransport: values.meansOfTransport,
    transportIdentification: values.transportIdentification,
    transportDocumentReference: values.transportDocumentReference
  })
  await step('transporters', firstOption('transporter'))
  if (shape.document) {
    await uploadDocument(client, journeyId, shape.document)
  }
  await step(DOCUMENTS_SLUG, {})
  const partySlugs = [
    'place-of-origin/select',
    'consignors/select',
    'consignees/select',
    'importers/select',
    'destinations/select'
  ]
  for (const slug of partySlugs) {
    await step(slug, firstOption('party'))
  }
}

const concurrencyTokenOn = (page) => {
  const token = [...page.dom.querySelectorAll('input[name="concurrencyToken"]')]
    .at(-1)
    ?.getAttribute('value')
  if (!token) {
    throw new Error(`No concurrency token on ${page.heading || 'the page'}`)
  }
  return token
}

const continueFromReviewOnceScanned = async (client, journeyId, review) => {
  const scanAttempts = 40
  const scanRetryDelayMs = 500
  let declarationPage
  for (let attempt = 0; attempt < scanAttempts; attempt++) {
    await client.document(pagePath(journeyId, `${DOCUMENTS_SLUG}/status`))
    declarationPage = await client.submit(
      pagePath(journeyId, 'declaration'),
      { step: 'review', concurrencyToken: concurrencyTokenOn(review) },
      review.crumb
    )
    if (declarationPage.status === HTTP_OK) {
      break
    }
    await new Promise((resolve) => setTimeout(resolve, scanRetryDelayMs))
  }
  return declarationPage
}

export const submitNotification = async (client, journeyId) => {
  const review = await client.document(pagePath(journeyId, 'notification-view'))
  if (review.status !== HTTP_OK) {
    throw new Error(`Check your answers did not render (${review.status})`)
  }
  const path = pagePath(journeyId, 'declaration')
  const declarationPage = await continueFromReviewOnceScanned(
    client,
    journeyId,
    review
  )
  if (declarationPage.status !== HTTP_OK) {
    throw new Error(
      `Continue from the review did not reach the declaration (status ${declarationPage.status}, went to ${declarationPage.location})`
    )
  }
  const posted = await client.submit(
    path,
    {
      step: 'declare',
      declaration: values.declaration,
      concurrencyToken: concurrencyTokenOn(declarationPage)
    },
    declarationPage.crumb || review.crumb
  )
  const confirmation = pagePath(journeyId, 'confirmation')
  if (posted.location !== confirmation) {
    throw new Error(
      `Declaration did not submit the notification (went to ${posted.location}, expected ${confirmation})`
    )
  }
}
