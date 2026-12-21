import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  expectOneLog,
  journeyContext,
  withLinkAddresses
} from '../../../test-support/converted-journey-context'
import { readHerokuOnlyData } from './heroku-only-data'

const {
  templatesPageOf,
  viewTemplatePageOf,
  createTemplatePage,
  deleteTemplatePage,
  discardTemplatePage
} = require('./templates')
const { REVIEW_OPTIONS } = require('./notification-pages')

const { contextForPage, pageWordsOf } = journeyContext('sign-in-to-dashboard')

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

const templatesContext = ({ data } = {}) =>
  contextForPage('templates', { data })

const deleteContext = (templateId, { body, data } = {}) => ({
  ...contextForPage('delete-template', {
    query: { template: templateId },
    body,
    data
  }),
  res: { locals: {} }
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
      [words.useTemplate]: '/elsewhere/:templateId',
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
    const data = { deletedTemplateName: 'My template' }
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

const viewContext = (templateId, { data = {} } = {}) => ({
  ...contextForPage('view-template', {
    query: { template: templateId },
    data
  }),
  res: { locals: {} }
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
        [words.useTemplate]: '/elsewhere/:templateId/use',
        [words.change]: '/elsewhere/:templateId/change/:section'
      }),
      model
    )

    expect(model.useHref).toBe(`/elsewhere/${liveAnimalsTemplate.id}/use`)
    expect(model.sections[0].cards[0].changeHref).toBe(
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
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const data = {}
    const ctx = deleteContext(liveAnimalsTemplate.id, { data })
    const { value } = deleteTemplatePage.validate(ctx)

    const outcome = deleteTemplatePage.process(ctx, value)

    expect(data.deletedTemplateIds).toEqual([liveAnimalsTemplate.id])
    expect(data.deletedTemplateName).toBe(liveAnimalsTemplate.title)
    expect(outcome).toEqual({ redirect: templatesAddress })
    expectOneLog(
      info,
      'Template deleted',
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

describe('the create template page', () => {
  it('submits to the address its save link declares and cancels to the templates', () => {
    const ctx = withLinkAddresses(contextForPage('create-template'), {
      [pageWordsOf('create-template').saveAndContinue]: '/elsewhere/create'
    })
    const model = {}

    createTemplatePage.get(ctx, model)

    expect(model).toEqual({
      createAction: '/elsewhere/create',
      cancelHref: templatesAddress
    })
  })
})
