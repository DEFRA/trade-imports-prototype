const {
  MANUAL_ADDRESS_FIELDS,
  HOME_COUNTRY,
  countryItemsOf,
  kebabCased,
  missingRequiredFieldErrors,
  upperFirst
} = require('./address-fields')
const { addressOfPage, wordsOfPage } = require('./journey-pages')
const { showsAddTransporterBanner } = require('./notification-types')
const { errorListOf, refusal } = require('./page-errors')
const { listedAnswer, trimmed } = require('./posted-values')
const {
  COMMERCIAL_TRANSPORTER_COUNTRY,
  TRANSPORTER_BANNER_KEY,
  chooseTransporter,
  isTransporterTypeFlowOn
} = require('./transporters')
const { BLANK_ADDRESS, lookupStepOf } = require('./address-lookup-step')
const { logOf } = require('./transporter')
const { isNorthernIrelandPostcode } = require('../postcode-lookup/postcode')

const addressTextOf = (form) =>
  [
    form.addressLine1,
    form.addressLine2,
    form.townOrCity,
    form.county,
    form.postcode,
    form.country
  ]
    .filter(Boolean)
    .join(', ')

/**
 * The transporter's name, address text, approval number and details, from
 * the posted form, the approval number and the country. The address text
 * holds the posted address lines, town, county and postcode, and the posted
 * country when the form posts one.
 * @param {object} form The posted name, address lines, email and phone, and any country.
 * @param {object} options
 * @param {string} options.approvalNumber The transporter's approval number.
 * @param {string} options.country The transporter's country.
 */
function transporterRecordOf(form, { approvalNumber, country }) {
  return {
    name: form.name,
    address: addressTextOf(form),
    approvalNumber,
    details: {
      nameOrOrganisation: form.name,
      addressLine1: form.addressLine1,
      addressLine2: form.addressLine2,
      townOrCity: form.townOrCity,
      county: form.county,
      postcode: form.postcode,
      country,
      email: form.email,
      phone: form.phone
    }
  }
}

const addedTransporterOf = (form, { type, status, approvalNumber }) => ({
  id: `added-transporter-${Date.now()}`,
  ...transporterRecordOf(form, { approvalNumber, country: form.country }),
  type,
  status,
  statusTagClass: 'app-transporter-table__tag--new'
})

function addChosenTransporter(ctx, transporter) {
  const { data } = ctx
  data.addedTransporters = [transporter, ...(data.addedTransporters ?? [])]
  chooseTransporter(data, transporter.id)
  data[TRANSPORTER_BANNER_KEY] = { kind: 'added', name: transporter.name }
  data.transporterAddType = null
  console.info(
    'Transporter added',
    logOf(ctx, { transporterId: transporter.id })
  )
}

function authorisationBannerOf(ctx) {
  const { guidance } = wordsOfPage(ctx.journey, 'transporter')
  return {
    ...ctx.page.content.text.authorisationBanner,
    intro: guidance.authorisation,
    conditions: guidance.conditions,
    guidanceLinkText: guidance.linkText,
    daeraDocuments: guidance.daera,
    euDocuments: guidance.eu
  }
}

const rerenderAtStep = ({
  values,
  step,
  postcode = '',
  resultItems = [],
  errors = {}
}) =>
  refusal({
    errors,
    values: {
      ...values,
      country: values.country || HOME_COUNTRY,
      lookup: { step, postcode, resultItems }
    }
  })

function transporterTypeFlowModelOf(
  ctx,
  { step, transporterType, firstStep, addressLookup }
) {
  const words = ctx.page.content.text
  const flowWords = words.transporterTypeFlow
  const typeListAddress = addressOfPage(ctx.journey, 'transporter', {
    type: transporterType
  })
  const opensOnFirstStep = !addressLookup || step === firstStep
  return {
    caption: flowWords.caption,
    heading:
      step === 'results'
        ? (flowWords.selectAddressHeading ?? words.selectAddressHeading)
        : flowWords.heading,
    duplicateWarning: opensOnFirstStep ? flowWords.duplicateWarning : undefined,
    typeListGuidance:
      step === 'transporter' && flowWords.guidance
        ? { ...flowWords.guidance, listAddress: typeListAddress }
        : undefined,
    authorisationBanner: undefined,
    ...(transporterType === 'private' || opensOnFirstStep
      ? { backLink: typeListAddress }
      : {})
  }
}

function transporterFormPage({
  prefix,
  transporterType,
  fields,
  fixedCountry,
  approvalNumberOf,
  dashboardAddressOf,
  addressLookup,
  firstStep,
  acceptsPostcode,
  offersTransporterTypeFlow
}) {
  const postedName = (field) => `${prefix}${upperFirst(field)}`
  const idOf = (field) =>
    `transporter-${prefix.replace('transporter', '').toLowerCase()}-${kebabCased(field)}`

  const postedForm = (body) =>
    Object.fromEntries(
      fields.map((field) => [
        field,
        field === 'country' && fixedCountry
          ? fixedCountry
          : trimmed(body[postedName(field)])
      ])
    )

  const errorsOf = (form, words) =>
    missingRequiredFieldErrors({
      fields,
      posted: form,
      words: words.errors,
      errorOf: (field, text) => [
        postedName(field),
        { text, href: `#${idOf(field)}` }
      ]
    })

  const authorisationErrorsOf = (form, words) =>
    Object.fromEntries(
      Object.entries(errorsOf(form, words)).filter(
        ([key]) => key === postedName('authorisationNumber')
      )
    )

  const stepWithErrors = (errors) =>
    errors[postedName('authorisationNumber')] ? 'transporter' : 'details'

  async function lookupStepRerenderOf(ctx, form) {
    const { action } = ctx.body
    const words = ctx.page.content.text
    if (action === 'manual') {
      return rerenderAtStep({
        values: { ...form, ...BLANK_ADDRESS },
        step: 'details'
      })
    }
    if (action === 'change') {
      return rerenderAtStep({ values: form, step: 'postcode' })
    }
    if (action === 'transporter-continue') {
      const errors = authorisationErrorsOf(form, words)
      return rerenderAtStep({
        values: form,
        step: Object.keys(errors).length ? 'transporter' : 'postcode',
        errors
      })
    }
    if (action === 'find' || action === 'choose') {
      const found = await lookupStepOf({
        action,
        body: ctx.body,
        acceptsPostcode,
        words: words.errors
      })
      return rerenderAtStep({
        ...found,
        values: { ...form, ...found.address }
      })
    }
    return undefined
  }

  return {
    getOnError: true,

    get(ctx, model) {
      const { lookup = {}, ...posted } = model.values ?? {}
      const errors = model.errors ?? {}
      const step = addressLookup ? (lookup.step ?? firstStep) : 'details'
      const formValues = {
        ...Object.fromEntries(fields.map((field) => [field, ''])),
        country: fixedCountry ?? HOME_COUNTRY,
        ...posted
      }
      const bannerShown =
        fixedCountry &&
        (!addressLookup ||
          (step === 'transporter' &&
            showsAddTransporterBanner(ctx.data.notificationType)))
      Object.assign(model, {
        errors,
        errorList: errorListOf(errors),
        formValues,
        transporterFieldText: ctx.page.content.text.fields,
        showAddressLookup: addressLookup,
        lookupStep: step,
        lookupPostcode: lookup.postcode ?? '',
        lookupResultItems: lookup.resultItems ?? [],
        heading:
          step === 'results'
            ? ctx.page.content.text.selectAddressHeading
            : undefined,
        countryItems: fixedCountry
          ? [{ value: fixedCountry, text: fixedCountry, selected: true }]
          : countryItemsOf(formValues.country),
        commercialTransporterCountry: fixedCountry,
        authorisationBanner: bannerShown
          ? authorisationBannerOf(ctx)
          : undefined
      })
      if (offersTransporterTypeFlow && isTransporterTypeFlowOn(ctx.data)) {
        Object.assign(
          model,
          transporterTypeFlowModelOf(ctx, {
            step,
            transporterType,
            firstStep,
            addressLookup
          })
        )
      }
    },

    async validate(ctx) {
      if (ctx.body.action === 'cancel') {
        return { ok: true, value: { cancelled: true } }
      }
      const form = postedForm(ctx.body)
      const stepRerender = addressLookup
        ? await lookupStepRerenderOf(ctx, form)
        : undefined
      if (stepRerender) {
        return stepRerender
      }
      const errors = errorsOf(form, ctx.page.content.text)
      if (!Object.keys(errors).length) {
        return { ok: true, value: { form } }
      }
      return refusal({
        errors,
        values: addressLookup
          ? { ...form, lookup: { step: stepWithErrors(errors) } }
          : form
      })
    },

    process(ctx, { cancelled, form }) {
      if (cancelled) {
        const dashboardAddress = dashboardAddressOf(ctx)
        console.info(
          'Adding a transporter cancelled',
          logOf(ctx, { dashboardAddress })
        )
        return { redirect: dashboardAddress }
      }
      const { addedTransporter } = ctx.page.content.text
      addChosenTransporter(
        ctx,
        addedTransporterOf(form, {
          ...addedTransporter,
          approvalNumber: approvalNumberOf(form, addedTransporter)
        })
      )
    }
  }
}

/**
 * The private transporter add page's hooks.
 * @param {object} options
 * @param {(ctx: object) => string} options.dashboardAddressOf The address Cancel returns to.
 * @param {boolean} [options.addressLookup] Finds the address by postcode before the details.
 * @param {boolean} [options.offersTransporterTypeFlow] With the session's transporter type flow on, shows the page file's `transporterTypeFlow` words and a duplicate warning, and goes back to the private transporters list.
 */
const transporterAddPrivatePageOf = ({
  dashboardAddressOf,
  addressLookup = false,
  offersTransporterTypeFlow = false
}) =>
  transporterFormPage({
    prefix: 'transporterPrivate',
    transporterType: 'private',
    fields: MANUAL_ADDRESS_FIELDS,
    approvalNumberOf: (form, { approvalNumber }) => approvalNumber,
    dashboardAddressOf,
    addressLookup,
    firstStep: 'postcode',
    acceptsPostcode: () => true,
    offersTransporterTypeFlow
  })

/**
 * The commercial transporter add page's hooks.
 * @param {object} options
 * @param {(ctx: object) => string} options.dashboardAddressOf The address Cancel returns to.
 * @param {boolean} [options.addressLookup] Asks the authorisation number, then finds the address by postcode before the details.
 * @param {boolean} [options.offersTransporterTypeFlow] With the session's transporter type flow on, shows the page file's `transporterTypeFlow` words, a duplicate warning and the Northern Ireland guidance in place of the authorisation banner, and goes back to the commercial transporters list.
 */
const transporterAddCommercialPageOf = ({
  dashboardAddressOf,
  addressLookup = false,
  offersTransporterTypeFlow = false
}) =>
  transporterFormPage({
    prefix: 'transporterCommercial',
    transporterType: 'commercial',
    fields: ['authorisationNumber', ...MANUAL_ADDRESS_FIELDS],
    fixedCountry: COMMERCIAL_TRANSPORTER_COUNTRY,
    approvalNumberOf: (form) => form.authorisationNumber,
    dashboardAddressOf,
    addressLookup,
    firstStep: 'transporter',
    acceptsPostcode: isNorthernIrelandPostcode,
    offersTransporterTypeFlow
  })

const transporterAddPage = {
  getOnError: true,

  get(ctx, model) {
    const errors = model.errors ?? {}
    const selectedType =
      model.values?.transporterType ?? ctx.data.transporterAddType
    Object.assign(model, {
      errors,
      errorList: errorListOf(errors),
      transporterTypeItems: ctx.page.content.text.options.map(
        ({ value, text, hint }) => ({
          value,
          text,
          hint: hint ? { text: hint } : undefined,
          checked: selectedType === value
        })
      )
    })
  },

  validate(ctx) {
    const { options, errors } = ctx.page.content.text
    const transporterType = listedAnswer(ctx, {
      field: 'transporterType',
      options
    })
    if (transporterType) {
      return { ok: true, value: { transporterType } }
    }
    return refusal({
      values: {},
      errors: {
        transporterType: {
          text: errors.transporterType,
          href: '#transporter-type-private'
        }
      }
    })
  },

  process(ctx, { transporterType }) {
    ctx.data.transporterAddType = transporterType
  }
}

module.exports = {
  transporterAddPage,
  transporterAddPrivatePageOf,
  transporterAddCommercialPageOf,
  transporterRecordOf
}
