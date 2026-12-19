const { loadJourney, getJourneyIds } = require('./journey-engine')

/**
 * Loads the journey the request names for a tools page. When it does not
 * load, answers 404 with the journey error page, logs one line naming the
 * journey, and returns null.
 *
 * @param {object} req - Carries `params.journey`
 * @param {object} res
 * @param {object} [options]
 * @param {string} [options.contentDir] - A content folder laid out like content/; the live one when left out
 * @returns {object | null} The loaded journey
 */
function loadJourneyForToolsPage(req, res, { contentDir } = {}) {
  const journeyId = req.params.journey
  try {
    return loadJourney(journeyId, { contentDir })
  } catch (error) {
    console.warn(
      `Refused a request on ${req.path}: journey ${journeyId} did not load`
    )
    res.status(404).render('tools/journey-error', {
      journeyId,
      known: getJourneyIds(contentDir).includes(journeyId),
      loadError: error.message
    })
    return null
  }
}

module.exports = { loadJourneyForToolsPage }
