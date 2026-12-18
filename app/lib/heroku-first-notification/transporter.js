const { trimmed } = require('./posted-values')
const { overviewAddressOf, returnToOverview } = require('./save-and-return')
const { chooseTransporter, listedTransporters } = require('./transporters')

const addTransporterAddressOf = ({ page }) =>
  page.links.find(({ text }) => text === page.content.text.addTransporter).goto

const transporterPage = {
  get(ctx, model) {
    Object.assign(model, {
      overviewAddress: overviewAddressOf(ctx),
      addTransporterHref: addTransporterAddressOf(ctx),
      transporters: listedTransporters(ctx.data, ctx.page.path),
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
