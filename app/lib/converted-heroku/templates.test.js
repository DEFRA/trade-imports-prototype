import { afterEach, describe, expect, it, vi } from 'vitest'
import { load } from 'cheerio'
import {
  CHED_GERMINAL_REFERENCE,
  CHED_LIVE_ANIMALS_REFERENCE,
  expectOneLogAmongOthers,
  expectOneLog,
  germinalPackagesSession,
  journeyContext,
  quietInfoLog,
  templateBeingMadeSession,
  submitPage,
  withLinkAddresses
} from '../../../test-support/converted-journey-context'
import { readHerokuOnlyData } from './heroku-only-data'

const { trackTempDirs } = require('../../../test-support/content-folder')
const { shownText, viewEngine } = require('../../../test-support/view-engine')

const {
  templatesPageOf,
  viewTemplatePageOf,
  createTemplatePageOf,
  deleteTemplatePageOf,
  exampleTemplates,
  discardTemplatePage,
  saveTemplatePage,
  useTemplatePageOf,
  changeTemplateSectionPageOf
} = require('./templates')
const { applyFormActions } = require('./notification-mode')
const { REVIEW_OPTIONS, notificationPagesOf } = require('./notification-pages')
const { completenessOf } = require('./notification-completeness')
const { CHED_REFERENCE_FORMAT } = require('./draft-reference')

const deleteTemplatePage = deleteTemplatePageOf()

const {
  contextForPage,
  viewContextForPage,
  pageWordsOf,
  saveTemplateUnderReference
} = journeyContext('sign-in-to-dashboard')

const exampleTemplateIds = exampleTemplates().map(({ id }) => id)
const liveAnimalsTemplate = readHerokuOnlyData('dashboard-templates')[0]
const germinalTemplate = readHerokuOnlyData('dashboard-templates-germinal')[0]
const templatesAddress = '/sign-in-to-dashboard/templates'
const changeImportTypeLink = { href: '/change', text: 'Change' }

const templatesPageFor = (importTypeId) =>
  templatesPageOf({
    chosenImportTypeOf: () => ({
      id: importTypeId,
      name: pageWordsOf('templates').notificationTypeNames[importTypeId]
    }),
    changeImportTypeLinkOf: () => changeImportTypeLink
  })

const templatesPage = templatesPageFor('live-animals')
const createTemplatePage = createTemplatePageOf()

const templatesContext = ({ data } = {}) =>
  contextForPage('templates', { data })

const deleteContext = (templateId, { body, data } = {}) =>
  viewContextForPage('delete-template', {
    query: { template: templateId },
    body,
    data
  })

afterEach(() => {
  vi.restoreAllMocks()
})

describe('the templates page', () => {
  it('lists the live animals templates for live animals and the germinal ones for germinal products', () => {
    const live = {}
    templatesPageFor('live-animals').get(templatesContext(), live)
    const germinal = {}
    templatesPageFor('germinal-products').get(templatesContext(), germinal)

    expect(live.templates.map(({ id }) => id)).toContain(liveAnimalsTemplate.id)
    expect(live.templates.map(({ id }) => id)).not.toContain(
      germinalTemplate.id
    )
    expect(germinal.templates.map(({ id }) => id)).toContain(
      germinalTemplate.id
    )
    expect(germinal.templates.map(({ id }) => id)).not.toContain(
      liveAnimalsTemplate.id
    )
  })

  it('lists every type of template, with no type caption or change link, when given no import type', () => {
    const model = {}

    templatesPageOf().get(templatesContext(), model)

    expect(model.templates.map(({ id }) => id)).toEqual(
      expect.arrayContaining([liveAnimalsTemplate.id, germinalTemplate.id])
    )
    expect(model.typeCaption).toBeUndefined()
    expect(model.changeImportType).toBeUndefined()
  })

  it('captions the list with the chosen import type and offers its change link', () => {
    const model = {}

    templatesPage.get(templatesContext(), model)

    expect(model.typeCaption).toBe(
      pageWordsOf('templates').notificationTypeNames['live-animals']
    )
    expect(model.changeImportType).toEqual(changeImportTypeLink)
  })

  it('lists no templates for a type with no journey and says so in the page words', () => {
    const words = pageWordsOf('templates')
    const model = {}

    templatesPageFor('marine-fish').get(templatesContext(), model)

    expect(model.templates).toEqual([])
    expect(model.noTemplatesText).toBe(
      words.noTemplates.replace(
        '{type}',
        words.notificationTypeNames['marine-fish'].toLowerCase()
      )
    )
  })

  it('gives each template a review address of this journey', () => {
    const ctx = templatesContext()
    const model = {}

    templatesPage.get(ctx, model)

    const template = model.templates.find(
      ({ id }) => id === liveAnimalsTemplate.id
    )
    expect(template.viewHref).toBe(
      `/sign-in-to-dashboard/view-template?template=${liveAnimalsTemplate.id}`
    )
  })

  it('follows a changed use link and a changed create link in the page links', () => {
    const words = pageWordsOf('templates')
    const ctx = withLinkAddresses(templatesContext(), {
      [words.useTemplate]: '/elsewhere/:template',
      [words.createTemplate]: '/elsewhere/create'
    })
    const model = {}

    templatesPage.get(ctx, model)

    expect(model.templates[0].useHref).toBe(
      `/elsewhere/${model.templates[0].id}`
    )
    expect(model.createTemplateHref).toBe('/elsewhere/create?new=1')
  })

  it('shows the deleted template banner once, named from the page words', () => {
    const data = { templatesBanner: { kind: 'deleted', name: 'My template' } }
    const ctx = templatesContext({ data })
    const first = {}
    const second = {}

    templatesPage.get(ctx, first)
    templatesPage.get(ctx, second)

    expect(first.successMessage).toBe(
      pageWordsOf('templates').deleted.replace('{name}', 'My template')
    )
    expect(second.successMessage).toBeNull()
  })

  it('leaves out the templates the session has deleted', () => {
    const model = {}

    templatesPage.get(
      templatesContext({
        data: { deletedTemplateIds: [liveAnimalsTemplate.id] }
      }),
      model
    )

    expect(model.templates.map(({ id }) => id)).not.toContain(
      liveAnimalsTemplate.id
    )
  })
})

const viewContext = (templateId, { data = {} } = {}) =>
  viewContextForPage('view-template', {
    query: { template: templateId },
    data
  })

const viewTemplatePage = viewTemplatePageOf(REVIEW_OPTIONS)

const viewedTemplate = (templateId, { data } = {}) => {
  const model = {}
  viewTemplatePage.get(viewContext(templateId, { data }), model)
  return model
}

const cardsOf = (model) => model.sections.flatMap(({ cards }) => cards)

const rowValueOf = (card, key) =>
  card.rows.find((cardRow) => cardRow.key === key).value

describe('viewing a template', () => {
  const reviewWords = pageWordsOf('review-notification')

  it('shows the template with its date created, its sections and the delete and back addresses', () => {
    const model = viewedTemplate(liveAnimalsTemplate.id)

    expect(model.template.title).toBe(liveAnimalsTemplate.title)
    expect(model.dateCreated).toBe(liveAnimalsTemplate.dateCreated)
    expect(model.sections.map(({ heading }) => heading)).toEqual(
      Object.values(pageWordsOf('view-template').sections)
    )
    expect(model.deleteHref).toBe(
      `/sign-in-to-dashboard/delete-template?template=${liveAnimalsTemplate.id}`
    )
    expect(model.backLink).toBe(templatesAddress)
  })

  it('shows a species block for the commodity, with the template identification under the identification page labels', () => {
    const model = viewedTemplate(liveAnimalsTemplate.id)

    const commodityCard = cardsOf(model).find(
      ({ kind }) => kind === 'commodity'
    )
    expect(commodityCard.title).toBe('Horse (0101)')
    const [species] = commodityCard.speciesBlocks
    expect(species.speciesLabel).toBe('Equus cabalus')
    expect(species.rows[0]).toMatchObject({
      key: reviewWords.commodityCard.numberOfAnimals,
      value: '2'
    })
    expect(species.identification.rows.map(({ label }) => label)).toEqual([
      'Equus cabalus 1',
      'Equus cabalus 2'
    ])
    expect(species.identification.rows[0].values).toContain('I Am Maximus')
  })

  it('shows the not applicable words for an answer the template leaves empty, and no arrival date', () => {
    const model = viewedTemplate(liveAnimalsTemplate.id)

    const [originCard] = cardsOf(model)
    expect(rowValueOf(originCard, reviewWords.origin.internalReference)).toBe(
      reviewWords.notApplicable
    )
    const arrivalCard = cardsOf(model).find(
      ({ id }) => id === 'review-arrival-details'
    )
    expect(arrivalCard.rows.map(({ key }) => key)).toEqual([
      reviewWords.arrival.portOfEntry,
      reviewWords.arrival.meansOfTransport,
      reviewWords.arrival.transportIdentification,
      reviewWords.arrival.transportDocumentReference
    ])
  })

  it('shows the germinal quantity rows for a germinal template', () => {
    const model = viewedTemplate(germinalTemplate.id)

    const commodityCard = cardsOf(model).find(
      ({ kind }) => kind === 'commodity'
    )
    const [species] = commodityCard.speciesBlocks
    expect(species.rows.map(({ key, value }) => ({ key, value }))).toEqual([
      { key: reviewWords.commodityCard.germinalQuantity, value: '24' },
      {
        key: reviewWords.commodityCard.germinalPackages,
        value: reviewWords.notApplicable
      }
    ])
  })

  it('shows each comma-separated part of the transporter address the template lists on its own line', () => {
    const model = viewedTemplate(liveAnimalsTemplate.id)

    const transporterCard = cardsOf(model).find(
      ({ id }) => id === 'review-transport-details'
    )
    expect(
      rowValueOf(transporterCard, reviewWords.transporter.address)
    ).toEqual({
      isAddress: true,
      lines: [
        'Annaghkeen',
        'Knocklahard',
        'Co. Galway',
        'H91 XT2F',
        'Republic of Ireland'
      ]
    })
  })

  it('takes the use and change addresses from the page links with the template and the part named', () => {
    const words = pageWordsOf('view-template')
    const model = {}

    viewTemplatePage.get(
      withLinkAddresses(viewContext(liveAnimalsTemplate.id), {
        [words.useTemplate]: '/elsewhere/:template/use',
        [words.change]: '/elsewhere/:template/change/:section'
      }),
      model
    )

    expect(model.useHref).toBe(`/elsewhere/${liveAnimalsTemplate.id}/use`)
    expect(model.sections[0].cards[0].change.href).toBe(
      `/elsewhere/${liveAnimalsTemplate.id}/change/origin-of-the-import`
    )
  })

  it('leaves the visitor session as it was', () => {
    const data = { countryOfOrigin: 'France' }

    viewedTemplate(liveAnimalsTemplate.id, { data })

    expect(data).toEqual({ countryOfOrigin: 'France' })
  })

  it('redirects to the templates and warns once when the template is unknown', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = viewContext('no-such-template')

    expect(viewTemplatePage.load(ctx)).toEqual({ redirect: templatesAddress })
    expectOneLog(
      warn,
      'Template not found, redirected to the templates',
      { templateId: 'no-such-template' },
      ctx
    )
  })
})

describe('deleting a template', () => {
  it('shows the named template with its delete address and a way back to it', () => {
    const model = {}

    deleteTemplatePage.get(deleteContext(liveAnimalsTemplate.id), model)

    expect(model.summaryRows[0].value.text).toBe(liveAnimalsTemplate.title)
    expect(model.deleteAction).toBe(
      `/sign-in-to-dashboard/delete-template?template=${liveAnimalsTemplate.id}`
    )
    expect(model.backLink).toBe(
      `/sign-in-to-dashboard/view-template?template=${liveAnimalsTemplate.id}`
    )
  })

  it('redirects to the templates and warns once with the template when it is unknown', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = deleteContext('no-such-template')

    expect(deleteTemplatePage.load(ctx)).toEqual({ redirect: templatesAddress })
    expectOneLog(
      warn,
      'Template not found, redirected to the templates',
      { templateId: 'no-such-template' },
      ctx
    )
  })

  it('stores the deletion, names the template for the banner, logs once and returns to the templates', () => {
    const info = quietInfoLog()
    const data = {}
    const ctx = deleteContext(liveAnimalsTemplate.id, { data })
    const { value } = deleteTemplatePage.validate(ctx)

    const outcome = deleteTemplatePage.process(ctx, value)

    expect(data.deletedTemplateIds).toEqual([liveAnimalsTemplate.id])
    expect(data.templatesBanner).toEqual({
      kind: 'deleted',
      name: liveAnimalsTemplate.title
    })
    expect(outcome).toEqual({ redirect: templatesAddress })
    expectOneLog(
      info,
      'Example template deleted',
      { templateId: liveAnimalsTemplate.id },
      ctx
    )
  })

  it('stores nothing for an unknown template on confirming and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const data = {}
    const ctx = deleteContext('no-such-template', { data })
    const { value } = deleteTemplatePage.validate(ctx)

    const outcome = deleteTemplatePage.process(ctx, value)

    expect(data.deletedTemplateIds).toBeUndefined()
    expect(outcome).toEqual({ redirect: templatesAddress })
    expectOneLog(
      warn,
      'Template not found, redirected to the templates',
      { templateId: 'no-such-template' },
      ctx
    )
  })
})

describe('discarding a template', () => {
  it('returns to the templates and warns once, as no template is being created', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = contextForPage('discard-template')

    expect(discardTemplatePage.load(ctx)).toEqual({
      redirect: templatesAddress
    })
    expectOneLog(
      warn,
      'No template is being created, redirected to the templates',
      {},
      ctx
    )
  })
})

describe('making and using templates in a journey that builds every template action', () => {
  const journey = journeyContext('import-notification')
  const useTemplatePage = useTemplatePageOf(REVIEW_OPTIONS)
  const changeTemplateSectionPage = changeTemplateSectionPageOf(REVIEW_OPTIONS)
  const pageContext = (pageId, { data = {}, query = {}, body = {} } = {}) =>
    journey.contextForPage(pageId, { data, query, body })
  const listedTemplatesOf = (data) => {
    const model = {}
    templatesPageOf().get(pageContext('templates', { data }), model)
    return model
  }
  const bannerOf = (kind, name) =>
    journey.pageWordsOf('templates')[kind].replace('{name}', name)

  it('starts a template on new=1 and opens the notification type, logging once', () => {
    const info = quietInfoLog()
    const data = { notificationReference: 'GBN-AG-26-OLD001' }
    const ctx = pageContext('create-template', { data, query: { new: '1' } })

    expect(createTemplatePage.load(ctx)).toEqual({
      redirect: journey.pageAddressOf('notification-type')
    })
    expect(data.templateBeingMade).toEqual({})
    expect(data.notificationReference).toBeUndefined()
    expectOneLog(info, 'Template started', {}, ctx)
  })

  it('names the template and opens the origin, or the review when made from a notification', () => {
    quietInfoLog()
    const named = (data) =>
      createTemplatePage.process(
        pageContext('create-template', { data }),
        createTemplatePage.validate(
          pageContext('create-template', { body: { templateName: ' Cattle ' } })
        ).value
      )
    const fromScratch = templateBeingMadeSession()
    const fromNotification = {
      templateBeingMade: { madeFromReference: 'GBN-TEST-1' }
    }

    expect(named(fromScratch)).toEqual({
      redirect: journey.pageAddressOf('origin-of-the-import')
    })
    expect(fromScratch.templateBeingMade.name).toBe('Cattle')
    expect(named(fromNotification)).toEqual({
      redirect: journey.pageAddressOf('review-notification')
    })
  })

  it('refuses to name a template when none is being made, returning to the templates and warning once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = pageContext('create-template', {
      body: { templateName: 'Cattle' }
    })

    expect(
      createTemplatePage.process(ctx, createTemplatePage.validate(ctx).value)
    ).toEqual({ redirect: journey.pageAddressOf('templates') })
    expectOneLog(
      warn,
      'No template is being created, redirected to the templates',
      {},
      ctx
    )
  })

  it('saves the template being made, which the templates page lists under the saved banner once', () => {
    quietInfoLog()
    const data = {
      ...journey.completeSession(),
      ...templateBeingMadeSession({ name: 'Cattle' }),
      notificationReference: 'GBN-AG-26-TPL001'
    }

    const outcome = saveTemplatePage.load(
      pageContext('save-template', { data })
    )
    const first = listedTemplatesOf(data)
    const again = listedTemplatesOf(data)

    expect(outcome).toEqual({ redirect: journey.pageAddressOf('templates') })
    expect(data.templateBeingMade).toBeUndefined()
    expect(first.templates[0].title).toBe('Cattle')
    expect(first.templates[0].origin).toBe(
      journey.completeSession().countryOfOrigin
    )
    expect(first.successMessage).toBe(bannerOf('saved', 'Cattle'))
    expect(again.successMessage).toBeNull()
  })

  it('gives a template saved after another is deleted a new id, keeping the other saved template under its name', () => {
    quietInfoLog()
    const data = {}
    const saveCompleteTemplate = (name) =>
      journey.saveTemplateUnderReference(data, 'GBN-TEST-1', {
        name,
        answers: journey.completeSession()
      })
    const first = saveCompleteTemplate('First')
    const second = saveCompleteTemplate('Second')
    const deleteFirstContext = pageContext('delete-template', {
      data,
      query: { template: first.id }
    })
    deleteTemplatePage.process(
      deleteFirstContext,
      deleteTemplatePage.validate(deleteFirstContext).value
    )

    const third = saveCompleteTemplate('Third')

    expect([first.id, second.id]).not.toContain(third.id)
    expect(data.savedTemplates.map(({ id, title }) => ({ id, title }))).toEqual(
      [
        { id: third.id, title: 'Third' },
        { id: second.id, title: 'Second' }
      ]
    )
  })

  it('deletes a saved template, keeping every example template listed', () => {
    quietInfoLog()
    const data = {}
    const saved = journey.saveTemplateUnderReference(data, 'GBN-TEST-1', {
      name: 'Cattle',
      answers: journey.completeSession()
    })
    const ctx = pageContext('delete-template', {
      data,
      query: { template: saved.id }
    })

    deleteTemplatePage.process(ctx, deleteTemplatePage.validate(ctx).value)
    const model = listedTemplatesOf(data)

    expect(data.savedTemplates).toEqual([])
    expect(data.deletedTemplateIds).toBeUndefined()
    expect(model.templates.map(({ id }) => id)).toEqual(
      expect.arrayContaining(exampleTemplateIds)
    )
    expect(model.successMessage).toBe(bannerOf('deleted', 'Cattle'))
  })

  it('deletes a changed example template, so the example is listed no more, under the deleted banner', () => {
    quietInfoLog()
    const data = {}
    changeTemplateSectionPage.load(
      pageContext('change-template-section', {
        data,
        query: { template: liveAnimalsTemplate.id, section: 'arrival-details' }
      })
    )
    saveTemplatePage.load(pageContext('save-template', { data }))
    const ctx = pageContext('delete-template', {
      data,
      query: { template: liveAnimalsTemplate.id }
    })

    deleteTemplatePage.process(ctx, deleteTemplatePage.validate(ctx).value)
    const model = listedTemplatesOf(data)

    expect(data.savedTemplates).toEqual([])
    expect(model.templates.map(({ id }) => id)).not.toContain(
      liveAnimalsTemplate.id
    )
    expect(model.successMessage).toBe(
      bannerOf('deleted', liveAnimalsTemplate.title)
    )
  })

  it('starts each use of a template saved from a submitted notification under its own new reference, with no transporter type flow from the template', () => {
    quietInfoLog()
    const data = {}
    const saved = journey.saveTemplateUnderReference(data, 'GBN-TEST-1', {
      name: 'Cattle',
      answers: { ...journey.completeSession(), transporterTypeFlow: true }
    })
    delete data.transporterTypeFlow
    const use = () =>
      useTemplatePage.load(
        pageContext('use-template', { data, query: { template: saved.id } })
      )

    use()
    use()
    const references = data.draftNotifications.map(({ reference }) => reference)

    expect(references).toHaveLength(2)
    expect(new Set(references).size).toBe(2)
    expect(references).not.toContain('GBN-TEST-1')
    expect(data.countryOfOrigin).toBe(journey.completeSession().countryOfOrigin)
    expect(data.transporterTypeFlow).toBeUndefined()
  })

  it('starts a draft with no arrival date, as a live animals notification, from a template saved with an arrival date and no notification type', () => {
    quietInfoLog()
    const data = {}
    const answers = {
      ...journey.completeSession(),
      arrivalDateAtPort: '16/6/2027',
      notificationType: null
    }
    const saved = journey.saveTemplateUnderReference(data, 'GBN-TEST-1', {
      name: 'Cattle',
      answers
    })

    useTemplatePage.load(
      pageContext('use-template', { data, query: { template: saved.id } })
    )

    expect(data.countryOfOrigin).toBe(answers.countryOfOrigin)
    expect(data.arrivalDateAtPort).toBeUndefined()
    expect(data.notificationType).toBe('live-animals')
  })

  it('opens a section of a template saved with a region of origin code answered Yes, with the code after its country prefix', () => {
    quietInfoLog()
    const data = {}
    const saved = journey.saveTemplateUnderReference(data, 'GBN-TEST-1', {
      name: 'Cattle',
      answers: {
        ...journey.completeSession(),
        regionOfOriginRequired: 'No',
        regionOfOriginCode: 'FR-01010101',
        regionOfOriginCodeSuffix: null
      }
    })

    changeTemplateSectionPage.load(
      pageContext('change-template-section', {
        data,
        query: { template: saved.id, section: 'origin-of-the-import' }
      })
    )

    expect(data).toMatchObject({
      regionOfOriginRequired: 'Yes',
      regionOfOriginCode: 'FR-01010101',
      regionOfOriginCodeSuffix: '01010101'
    })
  })

  it('discards the template being made from its review, with the deleted banner on the templates', () => {
    const info = quietInfoLog()
    const data = templateBeingMadeSession({ name: 'Cattle' })
    const ctx = pageContext('discard-template', { data })
    const model = {}

    expect(discardTemplatePage.load(ctx)).toBeUndefined()
    discardTemplatePage.get(ctx, model)
    const outcome = discardTemplatePage.process(ctx)

    expect(model.summaryRows[0].value.text).toBe('Cattle')
    expect(model.backLink).toBe(journey.pageAddressOf('review-notification'))
    expect(outcome).toEqual({ redirect: journey.pageAddressOf('templates') })
    expect(data.templateBeingMade).toBeUndefined()
    expect(listedTemplatesOf(data).successMessage).toBe(
      bannerOf('deleted', 'Cattle')
    )
    expectOneLog(
      info,
      'Template being made discarded',
      { name: 'Cattle', reference: undefined },
      ctx
    )
  })

  it('shows the name of the template being discarded in a Name row', () => {
    const model = {}

    discardTemplatePage.get(
      pageContext('discard-template', {
        data: templateBeingMadeSession({ name: 'Cattle' })
      }),
      model
    )

    expect(model.summaryRows).toEqual([
      { key: { text: 'Name' }, value: { text: 'Cattle' } }
    ])
  })

  it('shows this template in the Name row when the template being discarded has no name', () => {
    const model = {}

    discardTemplatePage.get(
      pageContext('discard-template', { data: templateBeingMadeSession() }),
      model
    )

    expect(model.summaryRows).toEqual([
      { key: { text: 'Name' }, value: { text: 'this template' } }
    ])
  })

  it('names a discarded template with no name Template in the deleted banner', () => {
    quietInfoLog()
    const data = templateBeingMadeSession()

    discardTemplatePage.process(pageContext('discard-template', { data }))

    expect(listedTemplatesOf(data).successMessage).toBe(
      bannerOf(
        'deleted',
        journey.pageWordsOf('discard-template').unnamedTemplateBanner
      )
    )
  })

  it('starts a saved draft from a template and opens its review, logging once', () => {
    const info = quietInfoLog()
    const data = {}
    const ctx = pageContext('use-template', {
      data,
      query: { template: liveAnimalsTemplate.id }
    })

    expect(useTemplatePage.load(ctx)).toEqual({
      redirect: journey.pageAddressOf('review-notification')
    })
    expect(data.countryOfOrigin).toBe(
      liveAnimalsTemplate.review.countryOfOrigin
    )
    expect(data.notificationType).toBe('live-animals')
    expect(data.draftNotifications[0].reference).toBe(
      data.notificationReference
    )
    expectOneLogAmongOthers(
      info,
      'Template used',
      {
        templateId: liveAnimalsTemplate.id,
        reference: data.notificationReference
      },
      ctx
    )
  })

  it('records the template type as the type its species were chosen for', () => {
    quietInfoLog()
    const data = {}
    const ctx = pageContext('use-template', {
      data,
      query: { template: liveAnimalsTemplate.id }
    })

    useTemplatePage.load(ctx)

    expect(data.selectedSpecies.length).toBeGreaterThan(0)
    expect(data.speciesChosenForType).toBe('live-animals')
  })

  it('starts a draft from a template with its region of origin code, internal reference, arrival date and certification purpose, so its origin and additional details are complete', () => {
    quietInfoLog()
    const data = {}
    const ctx = pageContext('use-template', {
      data,
      query: { template: liveAnimalsTemplate.id }
    })

    useTemplatePage.load(ctx)
    const completeness = completenessOf(ctx, REVIEW_OPTIONS)

    expect(data).toMatchObject({
      regionOfOriginRequired: 'Yes',
      regionOfOriginCode: 'ROI-092032',
      regionOfOriginCodeSuffix: '092032',
      internalReference: null,
      arrivalDateAtPort: liveAnimalsTemplate.review.arrivalDateAtPort,
      certificationPurpose: liveAnimalsTemplate.review.certifiedFor
    })
    expect(completeness.origin).toBe(true)
    expect(completeness.additionalDetails).toBe(true)
  })

  it('saves a template being made with no name or answers as untitled, with no commodity, consignee or consignor added', () => {
    quietInfoLog()
    const words = journey.pageWordsOf('save-template')
    const data = {}

    const saved = journey.saveTemplateUnderReference(data)

    expect(saved).toMatchObject({
      title: words.untitledTemplate,
      commodityLabel: words.dashboard.notApplicable,
      consignee: words.notAdded,
      consignor: words.notAdded
    })
    expect(listedTemplatesOf(data).successMessage).toBe(
      bannerOf('saved', words.untitledTemplate)
    )
  })

  it('saves a changed template section when the visitor continues, opening the template under the updated banner once', () => {
    quietInfoLog()
    const { pages } = notificationPagesOf({
      dashboardAddressOf: () => '/dashboard'
    })
    const data = {}
    changeTemplateSectionPage.load(
      pageContext('change-template-section', {
        data,
        query: {
          template: liveAnimalsTemplate.id,
          section: 'origin-of-the-import'
        }
      })
    )
    const originContext = pageContext('origin-of-the-import', {
      data,
      body: {
        action: 'continue',
        countryOfOrigin: 'France',
        regionOfOriginRequired: 'No',
        internalReference: ''
      }
    })
    const viewContext = pageContext('view-template', {
      data,
      query: { template: liveAnimalsTemplate.id }
    })
    const viewModelOf = () => {
      const model = {}
      viewTemplatePageOf(REVIEW_OPTIONS).get(viewContext, model)
      return model
    }

    const continued = submitPage(pages['origin-of-the-import'], originContext)
    const saved = saveTemplatePage.load(pageContext('save-template', { data }))
    const first = viewModelOf()
    const again = viewModelOf()

    expect(continued).toEqual({
      redirect: journey.pageAddressOf('save-template')
    })
    expect(saved).toEqual({
      redirect: `${journey.pageAddressOf('view-template')}?template=${liveAnimalsTemplate.id}`
    })
    expect(data.savedTemplates[0].answers.countryOfOrigin).toBe('France')
    expect(first.successMessage).toBe(
      journey
        .pageWordsOf('view-template')
        .updated.replace('{name}', liveAnimalsTemplate.title)
    )
    expect(again.successMessage).toBeNull()
  })

  it('gives a page the form actions of each mode: a template section with a cancel to the template, a template with a cancel to the review, an amend, and none otherwise', () => {
    quietInfoLog()
    const { formActions: words } = journey.pageWordsOf('origin-of-the-import')
    const sectionData = {}
    changeTemplateSectionPage.load(
      pageContext('change-template-section', {
        data: sectionData,
        query: {
          template: liveAnimalsTemplate.id,
          section: 'origin-of-the-import'
        }
      })
    )
    const actionsOf = (data) => {
      const ctx = journey.viewContextForPage('origin-of-the-import', { data })
      applyFormActions(ctx)
      return ctx.res.locals.formActions
    }

    expect(actionsOf(sectionData)).toEqual({
      mode: 'templateSection',
      ...words.templateSection,
      cancelHref: `${journey.pageAddressOf('view-template')}?template=${liveAnimalsTemplate.id}`
    })
    expect(actionsOf(templateBeingMadeSession())).toEqual({
      mode: 'template',
      ...words.template,
      cancelHref: journey.pageAddressOf('review-notification')
    })
    expect(
      actionsOf({ amendedNotificationReference: 'GBN-AG-26-7K8M2P' })
    ).toEqual({ mode: 'amend', ...words.amend })
    expect(actionsOf({})).toBeUndefined()
  })

  it('opens a section of a template as a template being made, which replaces it in one listed place when saved', () => {
    const info = quietInfoLog()
    const data = {}
    const ctx = pageContext('change-template-section', {
      data,
      query: { template: liveAnimalsTemplate.id, section: 'arrival-details' }
    })

    const opened = changeTemplateSectionPage.load(ctx)
    expectOneLog(
      info,
      'Template section opened to change',
      { templateId: liveAnimalsTemplate.id, section: 'arrival-details' },
      ctx
    )
    saveTemplatePage.load(pageContext('save-template', { data }))
    const listedIds = listedTemplatesOf(data).templates.map(({ id }) => id)

    expect(opened).toEqual({
      redirect: journey.pageAddressOf('arrival-details')
    })
    expect(data.savedTemplates.map(({ id, title }) => ({ id, title }))).toEqual(
      [{ id: liveAnimalsTemplate.id, title: liveAnimalsTemplate.title }]
    )
    expect(
      listedIds.filter((id) => id === liveAnimalsTemplate.id)
    ).toHaveLength(1)
  })

  it('opens the template itself for a section it does not have, warning once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = pageContext('change-template-section', {
      query: { template: liveAnimalsTemplate.id, section: 'declaration' }
    })

    expect(changeTemplateSectionPage.load(ctx)).toEqual({
      redirect: `${journey.pageAddressOf('view-template')}?template=${liveAnimalsTemplate.id}`
    })
    expectOneLog(
      warn,
      'Template section not found, redirected to the template',
      { templateId: liveAnimalsTemplate.id, section: 'declaration' },
      ctx
    )
  })

  it('redirects an unknown template on use to the templates, warning once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const ctx = pageContext('use-template', {
      query: { template: 'no-such-template' }
    })

    expect(useTemplatePage.load(ctx)).toEqual({
      redirect: journey.pageAddressOf('templates')
    })
    expectOneLog(
      warn,
      'Template not found, redirected to the templates',
      { templateId: 'no-such-template' },
      ctx
    )
  })
})

describe('the create template page', () => {
  it('submits to the address its save link declares and cancels to the templates', () => {
    const ctx = withLinkAddresses(contextForPage('create-template'), {
      [pageWordsOf('create-template').saveAndContinue]: '/elsewhere/create'
    })
    const model = {}

    createTemplatePage.get(ctx, model)

    expect(model).toEqual({
      createAction: '/elsewhere/create',
      makingTemplateFromNotification: false,
      cancelHref: templatesAddress
    })
  })

  const createTemplatePageFor = (importTypeId) =>
    createTemplatePageOf({ chosenImportTypeOf: () => ({ id: importTypeId }) })
  const startedContext = (data) =>
    contextForPage('create-template', { data, query: { new: '1' } })

  it('starts a template of the chosen import type on new=1, naming it next with Back to the templates, logging once', () => {
    const info = quietInfoLog()
    const page = createTemplatePageFor('germinal-products')
    const data = { notificationReference: 'GBN-AG-26-OLD001' }
    const ctx = startedContext(data)
    const model = {}

    expect(page.load(ctx)).toEqual({
      redirect: journeyContext('sign-in-to-dashboard').pageAddressOf(
        'create-template'
      )
    })
    page.get(contextForPage('create-template', { data }), model)

    expect(data.notificationType).toBe('germinal-products')
    expect(data.templateBeingMade).toEqual({})
    expect(data.notificationReference).toBeUndefined()
    expect(model.backLink).toBe(templatesAddress)
    expectOneLog(
      info,
      'Template started with the chosen import type',
      { notificationType: 'germinal-products' },
      ctx
    )
  })

  it('asks the type of a template started on new=1 when the chosen import type is not a notification type, keeping the page Back', () => {
    const info = quietInfoLog()
    const page = createTemplatePageFor('plants')
    const data = {}
    const ctx = startedContext(data)
    const model = {}

    expect(page.load(ctx)).toEqual({
      redirect: journeyContext('sign-in-to-dashboard').pageAddressOf(
        'notification-type'
      )
    })
    page.get(contextForPage('create-template', { data }), model)

    expect(data.notificationType).toBeNull()
    expect(model.backLink).toBeUndefined()
    expectOneLog(info, 'Template started', {}, ctx)
  })
})

describe('the create template page of a journey that makes templates from a notification', () => {
  const journey = journeyContext('import-notification')
  const words = journey.pageWordsOf('create-template')
  const { tempDir, removeAll } = trackTempDirs()

  afterEach(removeAll)

  const modelFor = (data) => {
    const model = {}
    createTemplatePage.get(
      journey.contextForPage('create-template', { data }),
      model
    )
    return model
  }

  const renderedPage = (model) =>
    load(
      viewEngine({ layoutDir: tempDir('layout') }).renderString(
        '{% include "includes/converted-heroku/dashboard-pages/create-template.html" %}',
        { ...model, content: { heading: 'Heading word', text: words } }
      )
    )

  it('continues and cancels to the cancel make template page while making a template from a notification', () => {
    const model = modelFor({
      templateBeingMade: { madeFromReference: 'GBN-TEST-1' }
    })
    const page = renderedPage(model)

    expect(model.makingTemplateFromNotification).toBe(true)
    expect(model.cancelHref).toBe(journey.pageAddressOf('cancel-make-template'))
    expect(shownText(page('.app-create-template-page__continue'))).toBe(
      words.continueFromNotification
    )
    expect(shownText(page('.app-create-template-page__cancel a'))).toBe(
      words.cancelToNotification
    )
    expect(page('.app-create-template-page__cancel a').attr('href')).toBe(
      journey.pageAddressOf('cancel-make-template')
    )
  })

  it('saves and continues and cancels to the templates for a new template', () => {
    const model = modelFor(templateBeingMadeSession())
    const page = renderedPage(model)

    expect(model.makingTemplateFromNotification).toBe(false)
    expect(shownText(page('.app-create-template-page__continue'))).toBe(
      words.saveAndContinue
    )
    expect(shownText(page('.app-create-template-page__cancel a'))).toBe(
      words.cancelToTemplates
    )
    expect(page('.app-create-template-page__cancel a').attr('href')).toBe(
      journey.pageAddressOf('templates')
    )
  })
})

describe('templates kept to one reference format', () => {
  const templateOptions = { referenceFormat: CHED_REFERENCE_FORMAT }

  const savedUnderEachFormat = () => {
    const data = {}
    quietInfoLog()
    saveTemplateUnderReference(data, 'GBN-AG-26-A1B2C3', { name: 'Horses' })
    const ched = saveTemplateUnderReference(data, CHED_LIVE_ANIMALS_REFERENCE, {
      name: 'Cattle'
    })
    return { data, ched }
  }

  it('records the reference of the notification a template is saved from', () => {
    const { ched } = savedUnderEachFormat()

    expect(ched.reference).toBe(CHED_LIVE_ANIMALS_REFERENCE)
  })

  it('lists only the templates saved under a reference in the format, and no examples', () => {
    const { data, ched } = savedUnderEachFormat()
    const model = {}

    templatesPageOf(templateOptions).get(templatesContext({ data }), model)

    expect(model.templates.map(({ id }) => id)).toEqual([ched.id])
  })

  it('lists both saved templates first and then the examples when given no format', () => {
    const { data } = savedUnderEachFormat()
    const model = {}

    templatesPageOf().get(templatesContext({ data }), model)

    expect(model.templates.map(({ id }) => id)).toEqual([
      ...data.savedTemplates.map(({ id }) => id),
      ...exampleTemplateIds
    ])
  })

  it.each([
    [
      'view template on load',
      'view-template',
      (ctx) => viewTemplatePageOf(REVIEW_OPTIONS, templateOptions).load(ctx)
    ],
    [
      'delete template on load',
      'delete-template',
      (ctx) => deleteTemplatePageOf(templateOptions).load(ctx)
    ],
    [
      'delete template on confirming',
      'delete-template',
      (ctx) => deleteTemplatePageOf(templateOptions).validate(ctx).value
    ],
    [
      'use template on load',
      'use-template',
      (ctx) => useTemplatePageOf(REVIEW_OPTIONS, templateOptions).load(ctx)
    ],
    [
      'change template section on load',
      'change-template-section',
      (ctx) =>
        changeTemplateSectionPageOf(REVIEW_OPTIONS, templateOptions).load(ctx)
    ]
  ])(
    'redirects an example template to the templates when kept to a format: %s',
    (_title, pageId, outcomeOf) => {
      quietInfoLog()
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      const ctx = viewContextForPage(pageId, {
        query: {
          template: exampleTemplateIds[0],
          section: 'origin-of-the-import'
        },
        data: {}
      })

      expect(outcomeOf(ctx)).toEqual({ redirect: templatesAddress })
    }
  )

  it.each([
    [
      'a live animals template gives a CHEDA reference',
      templateOptions,
      {},
      / - CHEDA$/
    ],
    [
      'a germinal products template gives a CHEDP reference',
      templateOptions,
      germinalPackagesSession(CHED_GERMINAL_REFERENCE, 2),
      / - CHEDP$/
    ],
    ['a template gives a GBN reference with no format', {}, {}, /^GBN/]
  ])('using %s', (_title, options, answers, expected) => {
    const data = {}
    quietInfoLog()
    const template = saveTemplateUnderReference(
      data,
      answers.notificationReference ?? CHED_LIVE_ANIMALS_REFERENCE,
      { name: 'Template', answers }
    )
    const ctx = contextForPage('use-template', {
      data,
      query: { template: template.id }
    })

    useTemplatePageOf(REVIEW_OPTIONS, options).load(ctx)

    expect(ctx.data.notificationReference).toMatch(expected)
  })
})
