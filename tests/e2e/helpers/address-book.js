/**
 * Opens the journey's address book, adds an address and chooses the category
 * on the add address page, then continues.
 * @param {import('@playwright/test').Page} page
 * @param {object} copy The journey's copy, with `expectOnPage`, `pageOf` and `text`.
 * @param {string} categoryValue The value of the category option chosen.
 */
async function startAddressBookAddress(page, copy, categoryValue) {
  const { expectOnPage, pageOf, text } = copy
  await page.goto(pageOf('address-book').path)
  await page
    .getByRole('button', { name: text('address-book', 'addAddress') })
    .click()
  await expectOnPage(page, 'address-book-add')
  await page
    .getByLabel(
      text('address-book-add', 'categoryOptions').find(
        ({ value }) => value === categoryValue
      ).text
    )
    .check()
  await page
    .getByRole('button', { name: text('address-book-add', 'continue') })
    .click()
}

module.exports = { startAddressBookAddress }
