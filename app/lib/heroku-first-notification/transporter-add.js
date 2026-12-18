const {
  MANUAL_ADDRESS_FIELDS,
  HOME_COUNTRY,
  countryItemsOf,
  kebabCased,
  missingRequiredFieldErrors,
  upperFirst
} = require('../converted-heroku/address-fields')
const {
  addressOfPage,
  wordsOfPage
} = require('../converted-heroku/journey-pages')
const { errorListOf, refusal } = require('./page-errors')
const { listedAnswer, trimmed } = require('../converted-heroku/posted-values')
const { chooseTransporter } = require('./transporters')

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

function transporterFormPage({
  prefix,
  fields,
  fixedCountry,
  approvalNumberOf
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

  return {
    getOnError: true,

    get(ctx, model) {
      const errors = model.errors ?? {}
      const formValues = {
        ...Object.fromEntries(fields.map((field) => [field, ''])),
        country: fixedCountry ?? HOME_COUNTRY,
        ...model.values
      }
      Object.assign(model, {
        errors,
        errorList: errorListOf(errors),
        formValues,
        fieldText: ctx.page.content.text.fields,
        countryItems: fixedCountry
          ? [{ value: fixedCountry, text: fixedCountry, selected: true }]
          : countryItemsOf(formValues.country),
        commercialTransporterCountry: fixedCountry,
        authorisationBanner: fixedCountry
          ? authorisationBannerOf(ctx)
          : undefined
      })
    },

    validate(ctx) {
      if (ctx.body.action === 'cancel') {
        return { ok: true, value: { cancelled: true } }
      }
      const form = postedForm(ctx.body)
      const errors = errorsOf(form, ctx.page.content.text)
      return Object.keys(errors).length
        ? refusal({ errors, values: form })
        : { ok: true, value: { form } }
    },

    process(ctx, { cancelled, form }) {
      if (cancelled) {
        return { redirect: addressOfPage(ctx.journey, 'dashboard') }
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

const transporterAddPrivatePage = transporterFormPage({
  prefix: 'transporterPrivate',
  fields: MANUAL_ADDRESS_FIELDS,
  approvalNumberOf: (form, { approvalNumber }) => approvalNumber
})

const transporterAddCommercialPage = transporterFormPage({
  prefix: 'transporterCommercial',
  fields: ['authorisationNumber', ...MANUAL_ADDRESS_FIELDS],
  fixedCountry: COMMERCIAL_COUNTRY,
  approvalNumberOf: (form) => form.authorisationNumber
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
  transporterAddPrivatePage,
  transporterAddCommercialPage
}
