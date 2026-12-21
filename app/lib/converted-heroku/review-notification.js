const { refusal } = require('./page-errors')
const { overviewAddressOf } = require('./save-and-return')
const { reviewOf } = require('./review-cards')
const { REFERENCE_QUERY_NAME, requestedValue } = require('./page-subject')
const { startNotification } = require('./start-notification')
const { linkAddressOf } = require('./page-links')
const { addressOfPage } = require('./journey-pages')
const { outstandingFollowUps } = require('./submission')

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
  const needsCertificate = followUps.includes('attachItahc')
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
    statusText: words.statuses[record.variant],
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

function recordModelOf(ctx, record, reviewOptions) {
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
    recordHeader: recordHeaderOf(ctx, record, {
      reviewedAnswers: reviewed.data,
      identificationOptions: reviewOptions.identificationOptions
    }),
    continueHref:
      record.variant === 'action-required'
        ? addressOfPage(ctx.journey, 'notification-hub')
        : undefined
  }
}

/**
 * The review of the notification's hooks. With recordOf, a reference in the
 * query reviews the notification recordOf finds for it: read only unless a
 * draft, loaded into the session first when a draft or action required, and
 * an unknown reference redirects to the address dashboardAddressOf gives.
 * @param {object} options
 * @param {boolean} options.asksForContactAddress Whether the review has a contact address card.
 * @param {'by-part'|'by-commodity'} [options.layout] The layout of the review's cards, as reviewOf takes it.
 * @param {object} [options.identificationOptions] The options the journey's identification page names species and chooses fields with.
 * @param {boolean} [options.offersDelete] Whether the review of the visitor's notification offers to delete it, through the page's delete link.
 * @param {Function} [options.recordOf] (ctx, reference) to the notification of that reference: its reference, variant, dateCreated, dateSubmitted and answers.
 * @param {Function} [options.dashboardAddressOf] ctx to the address of the visitor's dashboard.
 */
function reviewNotificationPageOf({
  asksForContactAddress,
  layout,
  identificationOptions,
  offersDelete = false,
  recordOf,
  dashboardAddressOf
}) {
  const reviewOptions = { asksForContactAddress, layout, identificationOptions }
  const requestedRecordOf = (ctx) => {
    const reference = requestedValue(ctx, REFERENCE_QUERY_NAME)
    return recordOf && reference
      ? { reference, record: recordOf(ctx, reference) }
      : undefined
  }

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
          reference: requested.reference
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
          ? recordModelOf(ctx, requested.record, reviewOptions)
          : {
              ...reviewOf(ctx, reviewOptions),
              deleteHref: offersDelete
                ? linkAddressOf(ctx, ctx.page.content.text.deleteNotification, {
                    query: {
                      [REFERENCE_QUERY_NAME]: ctx.data.notificationReference
                    }
                  })
                : undefined
            }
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
