const { refusal } = require('./page-errors')
const { overviewAddressOf } = require('./save-and-return')
const { reviewOf } = require('./review-cards')
const { REFERENCE_QUERY_NAME, requestedValue } = require('./page-subject')
const { startNotification } = require('./start-notification')
const { linkAddressOf } = require('./page-links')
const { addressOfPage } = require('./journey-pages')
const { outstandingFollowUps } = require('./submission')
const {
  hasAmendChangedAnswers,
  isAmending,
  isMakingTemplate,
  recordStatusOf
} = require('./notification-mode')

const VARIANTS_LOADED_INTO_SESSION = ['draft', 'action-required']

function loadRecordIntoSession(ctx, record) {
  startNotification(ctx.data, { sessionKeys: ctx.journey.session })
  Object.assign(ctx.data, record.answers)
  console.info('Notification loaded into the session for review', {
    journeyId: ctx.journey.id,
    pageId: ctx.page.id,
    reference: record.reference
  })
}

function actionRequiredWarningOf(answers, warnings, identificationOptions) {
  const followUps = outstandingFollowUps(answers, identificationOptions)
  const needsCertificate = followUps.includes('attachCertificate')
  const needsIdentification = followUps.includes('completeIdentification')
  if (needsCertificate && needsIdentification) {
    return warnings.identificationAndCertificate
  }
  if (needsIdentification) {
    return warnings.identification
  }
  return needsCertificate ? warnings.certificate : warnings.missingInformation
}

function recordHeaderOf(
  ctx,
  record,
  { reviewedAnswers, identificationOptions }
) {
  const words = ctx.page.content.text.recordHeader
  const statusTagModifiers = {
    draft: 'template',
    submitted: 'submitted',
    'action-required': 'submitted',
    'submission-complete': 'submission-complete'
  }
  const actionAddressOf = (text) =>
    linkAddressOf(ctx, text, {
      query: { [REFERENCE_QUERY_NAME]: record.reference }
    })
  const amends = ['submitted', 'action-required'].includes(record.variant)
  const isDraft = record.variant === 'draft'
  return {
    reference: record.reference,
    warning:
      record.variant === 'action-required'
        ? actionRequiredWarningOf(
            reviewedAnswers,
            words.warnings,
            identificationOptions
          )
        : undefined,
    status: recordStatusOf(words.statuses[record.variant]),
    statusModifier: statusTagModifiers[record.variant],
    dateLabel: isDraft ? words.dateCreated : words.dateSubmitted,
    dateValue: isDraft ? record.dateCreated : record.dateSubmitted,
    actions: [
      ...(amends ? [words.actions.amend] : []),
      words.actions.makeTemplate,
      words.actions.copyAsNew,
      words.actions.delete
    ].map((text) => ({ text, href: actionAddressOf(text) }))
  }
}

function recordModelOf(ctx, record, { reviewOptions, showsRecordHeader }) {
  const reviewed = VARIANTS_LOADED_INTO_SESSION.includes(record.variant)
    ? ctx
    : { ...ctx, data: record.answers }
  const readOnly = record.variant !== 'draft'
  const { sections } = reviewOf(reviewed, {
    ...reviewOptions,
    showsErrors: false,
    showsActionRequired: record.variant === 'action-required',
    ...(readOnly && { changeAddressOf: () => undefined })
  })
  return {
    sections,
    errorList: [],
    readOnly,
    ...(showsRecordHeader && {
      recordHeader: recordHeaderOf(ctx, record, {
        reviewedAnswers: reviewed.data,
        identificationOptions: reviewOptions.identificationOptions
      })
    }),
    continueHref:
      record.variant === 'action-required'
        ? addressOfPage(ctx.journey, 'notification-hub')
        : undefined
  }
}

function templateReviewModelOf(ctx, reviewOptions) {
  const words = ctx.page.content.text.template
  const { sections, errorList } = reviewOf(ctx, {
    ...reviewOptions,
    showsErrors: false,
    includesShipment: false
  })
  return {
    sections,
    errorList,
    heading: words.heading,
    saveTemplateHref: addressOfPage(ctx.journey, 'save-template'),
    saveTemplateText: words.save,
    deleteHref: addressOfPage(ctx.journey, 'discard-template')
  }
}

function notificationReviewModelOf(ctx, { reviewOptions, offersDelete }) {
  const amending = isAmending(ctx.data)
  const review = reviewOf(ctx, {
    ...reviewOptions,
    ...(amending && { showsErrors: false })
  })
  const words = ctx.page.content.text
  return {
    ...review,
    ...(hasAmendChangedAnswers(ctx.data) && {
      heading: words.amend.changedHeading
    }),
    deleteHref: offersDelete
      ? linkAddressOf(ctx, words.deleteNotification, {
          query: { [REFERENCE_QUERY_NAME]: ctx.data.notificationReference }
        })
      : undefined
  }
}

const sessionReviewModelOf = (ctx, options) =>
  isMakingTemplate(ctx.data)
    ? templateReviewModelOf(ctx, options.reviewOptions)
    : notificationReviewModelOf(ctx, options)

/**
 * The review of the notification's hooks. With recordOf, the value the
 * requested record query names reviews the notification recordOf finds for
 * it: read only unless a draft, loaded into the session first when a draft or
 * action required, with its record header unless showsRecordHeader is off,
 * going back to the address dashboardAddressOf gives when
 * requestedRecordGoesBackToDashboard is on, and an unknown value redirects to
 * that address, logged under the query's log field.
 * While a template is being made, the review leaves out the arrival date and
 * the documents, shows no errors, and offers to save or discard the template.
 * While a notification is amended, it shows no errors and offers to cancel
 * the amend through the page's cancel amend link, and once the amend has
 * changed an answer its heading is the page's amend changedHeading.
 * @param {object} options
 * @param {boolean} options.asksForContactAddress Whether the review has a contact address card.
 * @param {'by-part'|'by-commodity'} [options.layout] The layout of the review's cards, as reviewOf takes it.
 * @param {object} [options.identificationOptions] The options the journey's identification page names species and chooses fields with.
 * @param {boolean} [options.offersDelete] Whether the review of the visitor's notification offers to delete it, through the page's delete link.
 * @param {Function} [options.recordOf] (ctx, value) to the notification the requested record query's value names: its reference, variant, dateCreated, dateSubmitted and answers.
 * @param {Function} [options.dashboardAddressOf] ctx to the address of the visitor's dashboard.
 * @param {{ queryName: string, logField: string }} [options.requestedRecordQuery] The query name that names the requested record, and the log field its value is logged under. Defaults to the reference.
 * @param {boolean} [options.showsRecordHeader] Whether a requested record shows its record header. Defaults to true.
 * @param {boolean} [options.requestedRecordGoesBackToDashboard] Whether a requested record's Back goes to the address dashboardAddressOf gives. Defaults to false.
 */
function reviewNotificationPageOf({
  asksForContactAddress,
  layout,
  identificationOptions,
  offersDelete = false,
  recordOf,
  dashboardAddressOf,
  requestedRecordQuery = {
    queryName: REFERENCE_QUERY_NAME,
    logField: 'reference'
  },
  showsRecordHeader = true,
  requestedRecordGoesBackToDashboard = false
}) {
  const reviewOptions = { asksForContactAddress, layout, identificationOptions }
  const requestedRecordOf = (ctx) => {
    const recordKey = requestedValue(ctx, requestedRecordQuery.queryName)
    return recordOf && recordKey
      ? { recordKey, record: recordOf(ctx, recordKey) }
      : undefined
  }

  const requestedRecordModelOf = (ctx, record) => ({
    ...recordModelOf(ctx, record, { reviewOptions, showsRecordHeader }),
    ...(requestedRecordGoesBackToDashboard && {
      backLink: dashboardAddressOf(ctx)
    })
  })

  return {
    getOnError: true,

    load(ctx) {
      const requested = requestedRecordOf(ctx)
      if (!requested) {
        return undefined
      }
      if (!requested.record) {
        console.warn('Notification not found, redirected to the dashboard', {
          journeyId: ctx.journey.id,
          pageId: ctx.page.id,
          [requestedRecordQuery.logField]: requested.recordKey
        })
        return { redirect: dashboardAddressOf(ctx) }
      }
      if (VARIANTS_LOADED_INTO_SESSION.includes(requested.record.variant)) {
        loadRecordIntoSession(ctx, requested.record)
      }
      return undefined
    },

    get(ctx, model) {
      const requested = requestedRecordOf(ctx)
      Object.assign(
        model,
        { overviewAddress: overviewAddressOf(ctx) },
        requested?.record
          ? requestedRecordModelOf(ctx, requested.record)
          : sessionReviewModelOf(ctx, { reviewOptions, offersDelete })
      )
    },

    validate(ctx) {
      const { errorList } = reviewOf(ctx, reviewOptions)
      if (errorList.length === 0) {
        return { ok: true, value: {} }
      }
      return refusal({
        values: {},
        errors: Object.fromEntries(
          errorList.map((error) => [error.href, error])
        )
      })
    }
  }
}

module.exports = { reviewNotificationPageOf }
