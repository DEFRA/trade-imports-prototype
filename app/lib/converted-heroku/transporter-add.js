const {
  MANUAL_ADDRESS_FIELDS,
  HOME_COUNTRY,
  countryItemsOf,
  kebabCased,
  missingRequiredFieldErrors,
  upperFirst
} = require('./address-fields')
const { wordsOfPage } = require('./journey-pages')
const { showsAddTransporterBanner } = require('./notification-types')
const { errorListOf, refusal } = require('./page-errors')
const { listedAnswer, trimmed } = require('./posted-values')
const { chooseTransporter } = require('./transporters')
const { BLANK_ADDRESS, lookupStepOf } = require('./transporter-address-lookup')

const COMMERCIAL_COUNTRY = 'Northern Ireland'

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

const transporterOf = (form, { type, status, approvalNumber }) => ({
  id: `added-transporter-${Date.now()}`,
  name: form.name,
  address: addressTextOf(form),
  approvalNumber,
  type,
  status,
  statusTagClass: 'app-transporter-table__tag--new',
  details: {
    nameOrOrganisation: form.name,
    addressLine1: form.addressLine1,
    addressLine2: form.addressLine2,
    townOrCity: form.townOrCity,
    county: form.county,
    postcode: form.postcode,
    country: form.country,
    email: form.email,
    phone: form.phone
  }
})

function addChosenTransporter(ctx, transporter) {
  const { data } = ctx
  data.addedTransporters = [transporter, ...(data.addedTransporters ?? [])]
  chooseTransporter(data, transporter.id)
  data.transporterSuccessMessage = transporter.name
  data.transporterAddType = null
  console.info('Transporter added', {
    journeyId: ctx.journey.id,
    pageId: ctx.page.id,
    transporterId: transporter.id
  })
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

function transporterFormPage({
  prefix,
  fields,
  fixedCountry,
  approvalNumberOf,
  dashboardAddressOf,
  addressLookup,
  firstStep,
  acceptsPostcode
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
        console.info('Adding a transporter cancelled', {
          journeyId: ctx.journey.id,
          pageId: ctx.page.id,
          reference: ctx.data.notificationReference,
          dashboardAddress
        })
        return { redirect: dashboardAddress }
      }
      const { addedTransporter } = ctx.page.content.text
      addChosenTransporter(
        ctx,
        transporterOf(form, {
          ...addedTransporter,
          approvalNumber: approvalNumberOf(form, addedTransporter)
        })
      )
    }
  }
}

const transporterAddPrivatePageOf = ({
  dashboardAddressOf,
  addressLookup = false
}) =>
  transporterFormPage({
    prefix: 'transporterPrivate',
    fields: MANUAL_ADDRESS_FIELDS,
    approvalNumberOf: (form, { approvalNumber }) => approvalNumber,
    dashboardAddressOf,
    addressLookup,
    firstStep: 'postcode',
    acceptsPostcode: () => true
  })

const transporterAddCommercialPageOf = ({
  dashboardAddressOf,
  addressLookup = false
}) =>
  transporterFormPage({
    prefix: 'transporterCommercial',
    fields: ['authorisationNumber', ...MANUAL_ADDRESS_FIELDS],
    fixedCountry: COMMERCIAL_COUNTRY,
    approvalNumberOf: (form) => form.authorisationNumber,
    dashboardAddressOf,
    addressLookup,
    firstStep: 'transporter',
    acceptsPostcode: (postcode) => postcode.startsWith('BT')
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
  transporterAddCommercialPageOf
}
