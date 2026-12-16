const showsSampleView = ({ req, sample }) =>
  req.method === 'GET' && sample.sampleView !== undefined

function context(ctx) {
  if (!showsSampleView(ctx)) {
    return
  }
  ctx.data = { ...ctx.data, sampleView: ctx.sample.sampleView }
}

module.exports = { context }
