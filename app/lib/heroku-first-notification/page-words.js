/**
 * The words of one page of the journey, by page id, from the journey the
 * hook's context carries.
 */
const wordsOfPage = (journey, pageId) => journey.byId.get(pageId).content.text

module.exports = { wordsOfPage }
