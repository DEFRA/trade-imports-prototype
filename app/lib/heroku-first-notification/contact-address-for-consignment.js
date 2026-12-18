const { errorListOf, refusal } = require('./page-errors')
const { listedAnswer } = require('./posted-values')
const {
  chooseContactAddress,
  contactAddressItems,
  listedContactAddresses
} = require('./contact-addresses')

const addAddressLinkHrefOf = ({ page }) => {
  const { addBranchAddress: text } = page.content.text
  const link = page.links.find((candidate) => candidate.text === text)
  if (!link) {
    throw new Error(`Page ${page.id} has no link with the text ${text}`)
  }
  return link.goto
}

const contactAddressForConsignmentPage = {
  getOnError: true,

  get(ctx, model) {
    Object.assign(model, {
      errors: model.errors ?? {},
      errorList: errorListOf(model.errors),
      contactAddressItems: contactAddressItems(
        ctx.data,
        model.values?.contactAddressId ?? ctx.data.contactAddressId
      ),
      addAddressHref: `${addAddressLinkHrefOf(ctx)}?from=contact-address`
    })
  },

  validate(ctx) {
    const contactAddressId = listedAnswer(ctx, {
      field: 'contactAddressId',
      options: listedContactAddresses(ctx.data).map(({ id }) => ({ value: id }))
    })
    if (contactAddressId) {
      return { ok: true, value: { contactAddressId } }
    }
    return refusal({
      values: {},
      errors: {
        contactAddressId: {
          text: ctx.page.content.text.errors.contactAddress,
          href: '#contact-address'
        }
      }
    })
  },

  process(ctx, { contactAddressId }) {
    chooseContactAddress(ctx.data, contactAddressId)
  }
}

module.exports = { contactAddressForConsignmentPage }
