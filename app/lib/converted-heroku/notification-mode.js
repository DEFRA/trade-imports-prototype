const { asSaveAndReturn } = require('./save-and-return')
const { REFERENCE_DRAWN_BEFORE_TYPE_KEY } = require('./draft-reference')
const { addressOfPage } = require('./journey-pages')
const { addressWithQuery, linkAddressOf } = require('./page-links')
const { RETURN_QUERY_NAME } = require('./page-subject')
const { snapshotOf } = require('./submission')
const { refusal } = require('./page-errors')

const TEMPLATE_QUERY_NAME = 'template'

/**
 * Whether the visitor is making a template rather than a notification.
 *
 * @param {object} data the journey's session answers
 * @returns {boolean}
 */
const isMakingTemplate = (data) => Boolean(data.templateBeingMade)

/**
 * Whether the visitor is changing one section of a template.
 *
 * @param {object} data the journey's session answers
 * @returns {boolean}
 */
const isChangingTemplateSection = (data) =>
  Boolean(data.templateBeingMade?.replacedTemplateId)

/**
 * Whether the visitor is amending a notification they submitted.
 *
 * @param {object} data the journey's session answers
 * @returns {boolean}
 */
const isAmending = (data) => Boolean(data.amendedNotificationReference)

const comparableAnswersOf = (data) => {
  const answers = snapshotOf(data)
  for (const key of [
    'notificationStatus',
    'amendedNotificationReference',
    'answersBeforeAmend',
    REFERENCE_DRAWN_BEFORE_TYPE_KEY
  ]) {
    delete answers[key]
  }
  return answers
}

/**
 * Keeps the notification's answers as the amend starts with them, as
 * answersBeforeAmend.
 *
 * @param {object} data the journey's session answers
 */
function keepAnswersBeforeAmend(data) {
  data.answersBeforeAmend = comparableAnswersOf(data)
}

const sameAnswers = (answers, otherAnswers) =>
  [...new Set([...Object.keys(answers), ...Object.keys(otherAnswers)])].every(
    (key) => JSON.stringify(answers[key]) === JSON.stringify(otherAnswers[key])
  )

/**
 * Whether a notification is amended and any of its answers differ from those
 * the amend started with.
 *
 * @param {object} data the journey's session answers
 * @returns {boolean}
 */
const hasAmendChangedAnswers = (data) =>
  isAmending(data) &&
  Boolean(data.answersBeforeAmend) &&
  !sameAnswers(comparableAnswersOf(data), data.answersBeforeAmend)

/**
 * Whether the visitor's answers may be saved as a draft: not while a template
 * is being made or a notification amended.
 *
 * @param {object} data the journey's session answers
 * @returns {boolean}
 */
const maySaveDraft = (data) => !isMakingTemplate(data) && !isAmending(data)

const referenceShownFor = (data, notificationTypeNames) => {
  const typeName = notificationTypeNames[data.notificationType]
  return typeName
    ? `${typeName} - ${data.notificationReference}`
    : data.notificationReference
}

/**
 * The status line of the visitor's notification: Template, with the
 * template's name, while a template is being made; Amend while a notification
 * is amended, with the cancel amend address given; Draft otherwise. Its kind
 * is template, amend or draft.
 *
 * @param {object} data the journey's session answers
 * @param {{ template: string, amend: string, draft: string }} words the status words
 * @param {object} [notificationTypeNames] the name of each notification type, by id, shown before the reference
 * @param {string} [cancelAmendHref] the address of the cancel amend link
 * @returns {{ text: string, kind: string, reference: string, cancelAmendHref?: string }}
 */
function notificationStatusOf(
  data,
  words,
  notificationTypeNames = {},
  cancelAmendHref
) {
  if (isMakingTemplate(data)) {
    return {
      text: words.template,
      kind: 'template',
      reference: data.templateBeingMade.name ?? ''
    }
  }
  const reference = referenceShownFor(data, notificationTypeNames)
  if (isAmending(data)) {
    return {
      text: words.amend,
      kind: 'amend',
      reference,
      cancelAmendHref
    }
  }
  return { text: words.draft, kind: 'draft', reference }
}

/**
 * The address of the cancel amend link the journey's review of the
 * notification declares.
 *
 * @param {object} ctx the hook context
 * @returns {string}
 */
const cancelAmendAddressOf = (ctx) =>
  linkAddressOf(
    { ...ctx, page: ctx.journey.byId.get('review-notification') },
    ctx.page.content.text.notificationStatus.cancelAmend
  )

/**
 * While a notification is amended, gives the page's view the address of the
 * cancel amend link as cancelAmendHref. When the cancel amend is confirmed
 * on its own page, that address returns to the current page, and the view
 * is told the link opens a page as cancelAmendOpensPage.
 *
 * @param {object} ctx the hook context
 * @param {object} [options]
 * @param {boolean} [options.confirmsCancelAmendOnItsOwnPage=false] the cancel amend link opens a page that confirms it
 */
function applyCancelAmendAddress(
  ctx,
  { confirmsCancelAmendOnItsOwnPage = false } = {}
) {
  if (!isAmending(ctx.data)) {
    return
  }
  if (!confirmsCancelAmendOnItsOwnPage) {
    ctx.res.locals.cancelAmendHref = cancelAmendAddressOf(ctx)
    return
  }
  ctx.res.locals.cancelAmendHref = addressWithQuery(cancelAmendAddressOf(ctx), {
    [RETURN_QUERY_NAME]: ctx.page.path
  })
  ctx.res.locals.cancelAmendOpensPage = true
}

function formActionsOf(ctx) {
  const words = ctx.page.content.text.formActions
  if (isChangingTemplateSection(ctx.data)) {
    return {
      mode: 'templateSection',
      ...words.templateSection,
      cancelHref: addressOfPage(ctx.journey, 'view-template', {
        [TEMPLATE_QUERY_NAME]: ctx.data.templateBeingMade.replacedTemplateId
      })
    }
  }
  if (isMakingTemplate(ctx.data)) {
    return {
      mode: 'template',
      ...words.template,
      cancelHref: addressOfPage(ctx.journey, 'review-notification')
    }
  }
  if (isAmending(ctx.data)) {
    return { mode: 'amend', ...words.amend }
  }
  return undefined
}

/**
 * In a template section, template or amend mode, gives the page's view the
 * form actions of that mode as formActions.
 *
 * @param {object} ctx the hook context
 */
function applyFormActions(ctx) {
  const formActions = formActionsOf(ctx)
  if (formActions) {
    ctx.res.locals.formActions = formActions
  }
}

/**
 * Gives the page's view what the notification's mode shows on it: the cancel
 * amend address while a notification is amended, as applyCancelAmendAddress
 * gives it, and the form actions of a template section, template or amend
 * mode.
 *
 * @param {object} ctx the hook context
 * @param {object} [options]
 * @param {boolean} [options.confirmsCancelAmendOnItsOwnPage=false] the cancel amend link opens a page that confirms it
 */
function applyNotificationModeToView(ctx, options) {
  applyCancelAmendAddress(ctx, options)
  applyFormActions(ctx)
}

/**
 * The status line of a notification shown as a record: its status words, of
 * kind notification, with no reference beside them.
 *
 * @param {string} statusText the record's status words
 * @returns {{ text: string, kind: string, reference: string }}
 */
const recordStatusOf = (statusText) => ({
  text: statusText,
  kind: 'notification',
  reference: ''
})

const isBlank = (posted) =>
  posted === undefined ||
  posted === null ||
  (Array.isArray(posted) ? posted.every(isBlank) : String(posted).trim() === '')

const errorsForGivenAnswers = (errors, body) =>
  Object.fromEntries(
    Object.entries(errors).filter(([field]) => !isBlank(body[field]))
  )

/**
 * A question page's hooks whose refusal, while a template is being made,
 * keeps only the errors of answers the visitor gave. A refusal left with no
 * error accepts the page as its save and return does.
 *
 * @param {object} page a question page's hooks
 * @returns {object}
 */
function refusingOnlyGivenAnswersWhileMakingTemplate(page) {
  if (typeof page.validate !== 'function') {
    return page
  }
  return {
    ...page,
    validate(ctx) {
      const result = page.validate(ctx)
      if (result.ok || !isMakingTemplate(ctx.data)) {
        return result
      }
      const errors = errorsForGivenAnswers(result.errors ?? {}, ctx.body)
      if (Object.keys(errors).length > 0) {
        return refusal({ errors, values: result.values })
      }
      console.info('Blank answers accepted while making a template', {
        journeyId: ctx.journey.id,
        pageId: ctx.page.id,
        fields: Object.keys(result.errors ?? {})
      })
      return page.validate(asSaveAndReturn(ctx))
    }
  }
}

/**
 * A question page's hooks that, while one section of a template is changed,
 * store the page's answers as the page does and, when the visitor continues,
 * redirect to the save template page instead of the page's next one.
 *
 * @param {object} page a question page's hooks
 * @returns {object}
 */
function savingChangedTemplateSectionOnContinue(page) {
  if (typeof page.validate !== 'function') {
    return page
  }
  return {
    ...page,
    process(ctx, value) {
      const outcome = page.process?.(ctx, value)
      const savesTemplate =
        isChangingTemplateSection(ctx.data) &&
        ctx.body.action === 'continue' &&
        !outcome?.error
      if (!savesTemplate) {
        return outcome
      }
      console.info('Template section changed, saving the template', {
        journeyId: ctx.journey.id,
        pageId: ctx.page.id,
        templateId: ctx.data.templateBeingMade.replacedTemplateId
      })
      return { redirect: addressOfPage(ctx.journey, 'save-template') }
    }
  }
}

/**
 * A question page's hooks that, while a notification is amended, store the
 * page's answers as the page does and, when the visitor saves and returns to
 * the review, redirect to the review instead of the page's next one.
 *
 * @param {object} page a question page's hooks
 * @returns {object}
 */
function returningToReviewWhileAmending(page) {
  if (typeof page.validate !== 'function') {
    return page
  }
  return {
    ...page,
    process(ctx, value) {
      const outcome = page.process?.(ctx, value)
      const returnsToReview =
        isAmending(ctx.data) && ctx.body.action === 'review' && !outcome?.error
      if (!returnsToReview) {
        return outcome
      }
      console.info('Amended page saved, returning to the review', {
        journeyId: ctx.journey.id,
        pageId: ctx.page.id,
        reference: ctx.data.amendedNotificationReference
      })
      return { redirect: addressOfPage(ctx.journey, 'review-notification') }
    }
  }
}

/**
 * A page's hooks that, while a template is being made, redirect to the page
 * of the journey that redirectPageId names instead of showing the page.
 *
 * @param {object} page the page's hooks
 * @param {string} redirectPageId the id of the page redirected to
 * @returns {object}
 */
function leftOutWhileMakingTemplate(page, redirectPageId) {
  return {
    ...page,
    load(ctx) {
      if (!isMakingTemplate(ctx.data)) {
        return page.load?.(ctx)
      }
      console.info('Page left out of the template, redirected', {
        journeyId: ctx.journey.id,
        pageId: ctx.page.id,
        redirectPageId
      })
      return { redirect: addressOfPage(ctx.journey, redirectPageId) }
    }
  }
}

module.exports = {
  TEMPLATE_QUERY_NAME,
  applyCancelAmendAddress,
  applyFormActions,
  applyNotificationModeToView,
  cancelAmendAddressOf,
  hasAmendChangedAnswers,
  isChangingTemplateSection,
  keepAnswersBeforeAmend,
  isMakingTemplate,
  leftOutWhileMakingTemplate,
  isAmending,
  maySaveDraft,
  notificationStatusOf,
  recordStatusOf,
  refusingOnlyGivenAnswersWhileMakingTemplate,
  returningToReviewWhileAmending,
  savingChangedTemplateSectionOnContinue
}
