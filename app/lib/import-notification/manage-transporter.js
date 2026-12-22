const { checkedPostcode } = require('../converted-heroku/address-lookup-step')
const {
  ADDRESS_FIELDS,
  HOME_COUNTRY,
  countryItemsOf,
  kebabCased,
  missingRequiredFieldErrors,
  upperFirst
} = require('../converted-heroku/address-fields')
const { addressOfPage } = require('../converted-heroku/journey-pages')
const { errorListOf, refusal } = require('../converted-heroku/page-errors')
const {
  MANAGE_TRANSPORTER_ID_QUERY_NAME,
  requestedValue
} = require('../converted-heroku/page-subject')
const { trimmed } = require('../converted-heroku/posted-values')
const {
  applyTransporterTypeFlowChoice,
  logOf
} = require('../converted-heroku/transporter')
const { transporterRecordOf } = require('../converted-heroku/transporter-add')
const {
  COMMERCIAL_TRANSPORTER_COUNTRY,
  TRANSPORTER_BANNER_KEY,
  changeTransporter,
  contactLinesOf,
  deleteTransporter,
  isPrivateTransporter,
  isTransporterTypeFlowOn,
  manageableTransporter,
  transporterTypeOf
} = require('../converted-heroku/transporters')
const {
  formatPostcode,
  isFullPostcode,
  isNorthernIrelandPostcode,
  normalisePostcode
} = require('../postcode-lookup/postcode')

const POSTED_PREFIX = 'transporterChange'
const FORM_FIELDS = ['authorisationNumber', ...ADDRESS_FIELDS]

const fieldIdOf = (field) => `transporter-change-${kebabCased(field)}`

const postedNameOf = (field) => `${POSTED_PREFIX}${upperFirst(field)}`

const formFieldsOf = (form, errors) =>
  Object.fromEntries(
    FORM_FIELDS.map((field) => [
      field,
      {
        id: fieldIdOf(field),
        name: postedNameOf(field),
        value: form[field],
        errorMessage: errors[field]
      }
    ])
  )

function requestedTransporter(ctx) {
  const transporterId = requestedValue(ctx, MANAGE_TRANSPORTER_ID_QUERY_NAME)
  const transporter = isTransporterTypeFlowOn(ctx.data)
    ? manageableTransporter(ctx.data, transporterId)
    : undefined
  return { transporterId, transporter }
}

function redirectForUnmanageableTransporter(ctx, transporterId) {
  console.warn(
    'Transporter not manageable, redirected to the transporter page',
    logOf(ctx, { transporterId })
  )
  return { redirect: addressOfPage(ctx.journey, 'transporter') }
}

function loadManageableTransporter(ctx) {
  applyTransporterTypeFlowChoice(ctx)
  const { transporterId, transporter } = requestedTransporter(ctx)
  return transporter
    ? undefined
    : redirectForUnmanageableTransporter(ctx, transporterId)
}

const typeListAddressOf = (ctx, transporter) =>
  addressOfPage(ctx.journey, 'transporter', {
    type: transporterTypeOf(transporter.type)
  })

const pageAddressOf = (ctx, transporterId) =>
  addressOfPage(ctx.journey, ctx.page.id, {
    [MANAGE_TRANSPORTER_ID_QUERY_NAME]: transporterId
  })

const isCountryName = (part) =>
  part === COMMERCIAL_TRANSPORTER_COUNTRY ||
  countryItemsOf().some(({ value }) => value === part)

function addressPartsBeforeCountry(address) {
  const parts = String(address ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
  return isCountryName(parts.at(-1)) ? parts.slice(0, -1) : parts
}

function addressLinesOf(address) {
  const parts = addressPartsBeforeCountry(address)
  if (parts.length < 4) {
    return {
      addressLine1: parts[0] ?? '',
      addressLine2: '',
      townOrCity: parts[1] ?? '',
      county: '',
      postcode: parts[2] ?? ''
    }
  }
  return {
    addressLine1: parts[0],
    addressLine2: parts.slice(1, -3).join(', '),
    townOrCity: parts.at(-3),
    county: parts.at(-2),
    postcode: parts.at(-1)
  }
}

function addressFieldsOf(transporter) {
  const { details = {} } = transporter
  if (!details.addressLine1) {
    return addressLinesOf(transporter.address)
  }
  return {
    addressLine1: details.addressLine1,
    addressLine2: details.addressLine2 ?? '',
    townOrCity: details.townOrCity ?? '',
    county: details.county ?? '',
    postcode: details.postcode ?? ''
  }
}

const savedFormOf = (transporter) => ({
  authorisationNumber: transporter.approvalNumber ?? '',
  name: transporter.name ?? '',
  ...addressFieldsOf(transporter),
  ...contactLinesOf(transporter)
})

const postedFormOf = (ctx) =>
  Object.fromEntries(
    FORM_FIELDS.map((field) => [field, trimmed(ctx.body[postedNameOf(field)])])
  )

const requiredFieldsOf = (transporter) =>
  isPrivateTransporter(transporter)
    ? ['name', 'addressLine1', 'townOrCity', 'postcode']
    : ['authorisationNumber', 'name', 'addressLine1', 'townOrCity']

const fieldErrorOf = (field, text) => [
  field,
  { text, href: `#${fieldIdOf(field)}` }
]

function commercialPostcodeOf(form, errorWords) {
  return checkedPostcode(form.postcode, {
    acceptsPostcode: isNorthernIrelandPostcode,
    missingText: errorWords.northernIrelandPostcode,
    invalidText: errorWords.northernIrelandPostcode,
    field: 'postcode',
    href: `#${fieldIdOf('postcode')}`
  })
}

function privatePostcodeOf(form) {
  const normalised = normalisePostcode(form.postcode)
  return {
    postcode: isFullPostcode(normalised)
      ? formatPostcode(normalised)
      : form.postcode
  }
}

function checkedChangeForm(transporter, form, errorWords) {
  const errors = missingRequiredFieldErrors({
    fields: requiredFieldsOf(transporter),
    posted: form,
    words: errorWords,
    errorOf: fieldErrorOf
  })
  const { postcode, refusal: postcodeRefusal } = isPrivateTransporter(
    transporter
  )
    ? privatePostcodeOf(form)
    : commercialPostcodeOf(form, errorWords)
  return {
    errors: { ...errors, ...postcodeRefusal?.errors },
    form: { ...form, postcode }
  }
}

function changeOf(transporter, form) {
  const isPrivate = isPrivateTransporter(transporter)
  return {
    ...transporterRecordOf(form, {
      approvalNumber: isPrivate
        ? transporter.approvalNumber
        : form.authorisationNumber,
      country: isPrivate
        ? (transporter.details?.country ?? HOME_COUNTRY)
        : COMMERCIAL_TRANSPORTER_COUNTRY
    }),
    telephone: form.phone,
    email: form.email
  }
}

const typeWordsOf = (ctx, transporter) =>
  ctx.page.content.text.byType[transporterTypeOf(transporter.type)]

const changeTransporterPage = {
  getOnError: true,

  load: loadManageableTransporter,

  get(ctx, model) {
    const { transporterId, transporter } = requestedTransporter(ctx)
    const errors = model.errors ?? {}
    Object.assign(model, {
      errors,
      errorList: errorListOf(errors),
      isPrivate: isPrivateTransporter(transporter),
      typeWords: typeWordsOf(ctx, transporter),
      fields: formFieldsOf(
        model.values?.form ?? savedFormOf(transporter),
        errors
      ),
      formAction: pageAddressOf(ctx, transporterId),
      backLink: typeListAddressOf(ctx, transporter)
    })
  },

  validate(ctx) {
    const { transporterId, transporter } = requestedTransporter(ctx)
    if (!transporter) {
      return { ok: true, value: { transporterId } }
    }
    const { errors, form } = checkedChangeForm(
      transporter,
      postedFormOf(ctx),
      ctx.page.content.text.errors
    )
    if (Object.keys(errors).length) {
      return refusal({ errors, values: { form: postedFormOf(ctx) } })
    }
    return { ok: true, value: { transporterId, transporter, form } }
  },

  process(ctx, { transporterId, transporter, form }) {
    if (!transporter) {
      return redirectForUnmanageableTransporter(ctx, transporterId)
    }
    changeTransporter(ctx.data, transporterId, changeOf(transporter, form))
    ctx.data[TRANSPORTER_BANNER_KEY] = { kind: 'updated', name: form.name }
    console.info('Transporter changed', logOf(ctx, { transporterId }))
    return { redirect: typeListAddressOf(ctx, transporter) }
  }
}

function summaryRowsOf({ summary, approvedBy }, transporter) {
  const rows = [
    { key: summary.name, value: transporter.name },
    { key: summary.address, value: transporter.address }
  ]
  const commercialRows = isPrivateTransporter(transporter)
    ? []
    : [
        { key: summary.approvalNumber, value: transporter.approvalNumber },
        { key: summary.approvedBy, value: approvedBy }
      ]
  return [...rows, ...commercialRows].map(({ key, value }) => ({
    key: { text: key },
    value: { text: value }
  }))
}

const deleteTransporterPage = {
  load: loadManageableTransporter,

  get(ctx, model) {
    const { transporterId, transporter } = requestedTransporter(ctx)
    Object.assign(model, {
      typeWords: typeWordsOf(ctx, transporter),
      summaryRows: summaryRowsOf(ctx.page.content.text, transporter),
      formAction: pageAddressOf(ctx, transporterId),
      backLink: typeListAddressOf(ctx, transporter)
    })
  },

  validate(ctx) {
    return { ok: true, value: requestedTransporter(ctx) }
  },

  process(ctx, { transporterId, transporter }) {
    if (!transporter) {
      return redirectForUnmanageableTransporter(ctx, transporterId)
    }
    const chosenCleared = deleteTransporter(ctx.data, transporterId)
    ctx.data[TRANSPORTER_BANNER_KEY] = {
      kind: 'deleted',
      name: transporter.name
    }
    console.info(
      'Transporter deleted',
      logOf(ctx, { transporterId, chosenCleared })
    )
    return { redirect: typeListAddressOf(ctx, transporter) }
  }
}

module.exports = { changeTransporterPage, deleteTransporterPage }
