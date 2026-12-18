const { addressOfPage } = require('../converted-heroku/journey-pages')
const { trimmed } = require('../converted-heroku/posted-values')
const { overviewAddressOf, returnToOverview } = require('./save-and-return')
const { filled } = require('../converted-heroku/filled-text')
const {
  sentenceCasedName,
  takeBannerName
} = require('../converted-heroku/success-banner')
const { chooseTransporter, listedTransporters } = require('./transporters')

const transporterPage = {
  get(ctx, model) {
    const addedName = takeBannerName(ctx.data, 'transporterSuccessMessage')
    Object.assign(model, {
      overviewAddress: overviewAddressOf(ctx),
      addTransporterHref: addressOfPage(ctx.journey, 'transporter-add'),
      addedMessage: addedName
        ? filled(ctx.page.content.text.addedBanner, {
            name: sentenceCasedName(addedName)
          })
        : '',
      transporters: listedTransporters(ctx.data, (transporterId) =>
        addressOfPage(ctx.journey, 'address-book-view', {
          addressId: transporterId,
          return: ctx.page.path
        })
      ),
      selectedTransporterId: ctx.data.transporterId ?? ''
    })
  },

  validate(ctx) {
    return {
      ok: true,
      value: { transporterId: trimmed(ctx.body.transporterId) }
    }
  },

  process(ctx, { transporterId }) {
    if (transporterId && !chooseTransporter(ctx.data, transporterId)) {
      ctx.data.transporterId = null
      ctx.data.transporter = null
      console.warn('Unlisted transporter ignored, none kept', {
        journeyId: ctx.journey.id,
        pageId: ctx.page.id,
        transporterId
      })
    }
    return returnToOverview(ctx)
  }
}

module.exports = { transporterPage }
