const { readHerokuOnlyData } = require('../converted-heroku/heroku-only-data')
const { filled } = require('../converted-heroku/filled-text')
const { addressOfPage } = require('../converted-heroku/journey-pages')
const { trimmed } = require('../converted-heroku/posted-values')
const { linkAddressOf } = require('../converted-heroku/page-links')
const { isGerminalCategory } = require('./categories')
const { templateReviewOf } = require('./template-review')

const TEMPLATE_QUERY_NAME = 'template'
const TEMPLATE_DATA_FILES = [
  'dashboard-templates',
  'dashboard-templates-testing3',
  'dashboard-templates-germinal'
]

const isOfImportType = (template, importType) => {
  if (importType === 'germinal-products') {
    return isGerminalCategory(template.categoryLabel)
  }
  return (
    importType === 'live-animals' && !isGerminalCategory(template.categoryLabel)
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

const requestedTemplateId = (ctx) =>
  trimmed(
    ctx.query[TEMPLATE_QUERY_NAME] ??
      (ctx.preview ? ctx.sample?.[TEMPLATE_QUERY_NAME] : undefined)
  )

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

const templatesPage = {
  get(ctx, model) {
    const { data, page, res } = ctx
    const words = page.content.text
    const templates = availableTemplates(data)
      .filter(
        (template) =>
          !res.locals.importType ||
          isOfImportType(template, res.locals.importType)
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
      successMessage: deletedName
        ? filled(words.deleted, { name: deletedName })
        : null,
      noTemplatesText: filled(words.noTemplates, {
        type: (res.locals.importTypeName || words.notification).toLowerCase()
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
}

const viewTemplatePage = {
  load(ctx) {
    return templateRequestedBy(ctx)
      ? undefined
      : redirectForUnknownTemplate(ctx)
  },

  get(ctx, model) {
    const template = templateRequestedBy(ctx)
    Object.assign(model, {
      template,
      dateCreated: template.dateCreated,
      sections: templateReviewOf(ctx, template),
      useHref: linkAddressOf(ctx, ctx.page.content.text.useTemplate, {
        params: { templateId: template.id }
      }),
      deleteHref: addressOfTemplatePage(ctx, 'delete-template', template),
      backLink: addressOfPage(ctx.journey, 'templates')
    })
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
  templatesPage,
  viewTemplatePage,
  createTemplatePage,
  deleteTemplatePage,
  discardTemplatePage
}
