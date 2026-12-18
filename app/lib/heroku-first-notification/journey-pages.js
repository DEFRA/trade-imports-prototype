/**
 * The words of one page of the journey, by page id, from the journey the
 * hook's context carries.
 */
const wordsOfPage = (journey, pageId) => journey.byId.get(pageId).content.text

/**
 * The address of one page of the journey, by page id, from the journey the
 * hook's context carries, with the query names and values given.
 */
function addressOfPage(journey, pageId, query = {}) {
  const { path } = journey.byId.get(pageId)
  const queryString = new URLSearchParams(query).toString()
  return queryString ? `${path}?${queryString}` : path
}

module.exports = { wordsOfPage, addressOfPage }
