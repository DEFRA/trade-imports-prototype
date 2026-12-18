/**
 * The words of one page of the journey, by page id, from the journey the
 * hook's context carries.
 */
const wordsOfPage = (journey, pageId) => journey.byId.get(pageId).content.text

/**
 * The address of one page of the journey, by page id, from the journey the
 * hook's context carries.
 */
const addressOfPage = (journey, pageId) => journey.byId.get(pageId).path

module.exports = { wordsOfPage, addressOfPage }
