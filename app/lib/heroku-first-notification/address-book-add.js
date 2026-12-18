const { listedAnswer } = require('../converted-heroku/posted-values')

const listedAddressTypes = (ctx) =>
  ctx.page.content.text.addressTypeOptions.filter(({ divider }) => !divider)

const addressBookAddPage = {
  load(ctx) {
    ctx.data.addressBookAddressType = null
  },

  get(ctx, model) {
    Object.assign(model, {
      addressTypeItems: ctx.page.content.text.addressTypeOptions.map(
        ({ divider, value, text, hint }) =>
          divider
            ? { divider }
            : {
                value,
                text,
                hint: { text: hint },
                checked: value === ctx.data.addressBookAddressType
              }
      )
    })
  },

  validate(ctx) {
    const addressType = listedAnswer(ctx, {
      field: 'addressType',
      options: listedAddressTypes(ctx)
    })
    return { ok: true, value: { addressType } }
  },

  process(ctx, { addressType }) {
    ctx.data.addressBookAddressType = addressType
  }
}

module.exports = { addressBookAddPage }
