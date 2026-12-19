import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  expectOneLog,
  journeyContext,
  withLinkAddresses
} from '../../../test-support/converted-journey-context'
import { readHerokuOnlyData } from '../converted-heroku/heroku-only-data'

const {
  templatesPage,
  viewTemplatePage,
  createTemplatePage,
  deleteTemplatePage,
  discardTemplatePage
} = require('./templates')

const { contextForPage, pageWordsOf } = journeyContext('sign-in-to-dashboard')

const liveAnimalsTemplate = readHerokuOnlyData('dashboard-templates')[0]
const germinalTemplate = readHerokuOnlyData('dashboard-templates-germinal')[0]
const templatesAddress = '/sign-in-to-dashboard/templates'

const templatesContext = ({ importType, data } = {}) => ({
  ...contextForPage('templates', { data }),
  res: {
    locals: {
      importType,
      importTypeName: pageWordsOf('choose').types[importType]?.dashboardName
    }
  }
})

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
    templatesPage.get(templatesContext({ importType: 'live-animals' }), live)
    const germinal = {}
    templatesPage.get(
      templatesContext({ importType: 'germinal-products' }),
      germinal
    )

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

  it('lists no templates for a type with no journey and says so in the page words', () => {
    const model = {}

    templatesPage.get(templatesContext({ importType: 'marine-fish' }), model)

    expect(model.templates).toEqual([])
    expect(model.noTemplatesText).toBe(
      pageWordsOf('templates').noTemplates.replace(
        '{type}',
        pageWordsOf('choose').types['marine-fish'].dashboardName.toLowerCase()
      )
    )
  })

  it('gives each template a review address of this journey', () => {
    const ctx = templatesContext({ importType: 'live-animals' })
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
    const ctx = templatesContext({ importType: 'live-animals' })
    ctx.page.links = [
      {
        goto: '/elsewhere/:templateId',
        text: ctx.page.content.text.useTemplate
      },
      { goto: '/elsewhere/create', text: ctx.page.content.text.createTemplate }
    ]
    const model = {}

    templatesPage.get(ctx, model)

    expect(model.templates[0].useHref).toBe(
      `/elsewhere/${model.templates[0].id}`
    )
    expect(model.createTemplateHref).toBe('/elsewhere/create?new=1')
  })

  it('shows the deleted template banner once, named from the page words', () => {
    const data = { deletedTemplateName: 'My template' }
    const ctx = templatesContext({ importType: 'live-animals', data })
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
        importType: 'live-animals',
        data: { deletedTemplateIds: [liveAnimalsTemplate.id] }
      }),
      model
    )

    expect(model.templates.map(({ id }) => id)).not.toContain(
      liveAnimalsTemplate.id
    )
  })
})

const viewContext = (templateId) => ({
  ...contextForPage('view-template', { query: { template: templateId } }),
  res: { locals: {} }
})

describe('viewing a template', () => {
  it('shows the template with its date created, its sections and the delete and back addresses', () => {
    const model = {}

    viewTemplatePage.get(viewContext(liveAnimalsTemplate.id), model)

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

  it('gives each card the template values under the page words', () => {
    const model = {}

    viewTemplatePage.get(viewContext(liveAnimalsTemplate.id), model)

    const [about] = model.sections
    const [originCard] = about.cards
    expect(originCard.title).toBe(
      pageWordsOf('view-template').cards.importDetails
    )
    expect(originCard.rows[0]).toEqual({
      key: pageWordsOf('view-template').rows.countryOfOrigin,
      value: liveAnimalsTemplate.review.countryOfOrigin
    })
  })

  it('takes the use and change addresses from the page links with the template named', () => {
    const words = pageWordsOf('view-template')
    const model = {}

    viewTemplatePage.get(
      withLinkAddresses(viewContext(liveAnimalsTemplate.id), {
        [words.useTemplate]: '/elsewhere/:templateId/use',
        [words.cards.importDetails]: '/elsewhere/:templateId/change/origin'
      }),
      model
    )

    expect(model.useHref).toBe(`/elsewhere/${liveAnimalsTemplate.id}/use`)
    expect(model.sections[0].cards[0].changeHref).toBe(
      `/elsewhere/${liveAnimalsTemplate.id}/change/origin`
    )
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
    const ctx = contextForPage('create-template')
    ctx.page.links = [
      {
        goto: '/elsewhere/create',
        text: ctx.page.content.text.saveAndContinue
      }
    ]
    const model = {}

    createTemplatePage.get(ctx, model)

    expect(model).toEqual({
      createAction: '/elsewhere/create',
      cancelHref: templatesAddress
    })
  })
})
