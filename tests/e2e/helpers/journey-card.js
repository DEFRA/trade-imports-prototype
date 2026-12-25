/** The homepage journey card whose heading is the given title. */
function journeyCard(page, title) {
  return page.locator('.journey-card').filter({
    has: page.getByRole('heading', { name: title })
  })
}

module.exports = { journeyCard }
