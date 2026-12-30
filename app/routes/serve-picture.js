const servePicture =
  ({ lookup, logLabel }) =>
  (req, res) => {
    const file = lookup(req.params)
    if (!file) {
      console.warn(
        { ...req.params },
        `Refused ${logLabel}: not a plain name or not there`
      )
      res.status(404).type('text/plain').send('Not found')
      return
    }
    res.sendFile(file)
  }

module.exports = { servePicture }
