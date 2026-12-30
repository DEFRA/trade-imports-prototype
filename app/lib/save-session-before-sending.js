function savingSessionFirst(req, send) {
  return (...args) => {
    if (!req.session) {
      send(...args)
      return
    }
    req.session.save((err) => {
      if (err) {
        req.next(err)
        return
      }
      send(...args)
    })
  }
}

function saveSessionBeforeRedirectAndRender(req, res, next) {
  res.redirect = savingSessionFirst(req, res.redirect.bind(res))
  res.render = savingSessionFirst(req, res.render.bind(res))
  next()
}

module.exports = { saveSessionBeforeRedirectAndRender }
