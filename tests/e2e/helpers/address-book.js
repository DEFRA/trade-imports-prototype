const { expect } = require('@playwright/test')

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

/**
 * The row of the address book list whose text holds the entry's name.
 * @param {import('@playwright/test').Page} page
 * @param {string} entryName
 * @returns {import('@playwright/test').Locator}
 */
const addressBookEntryRow = (page, entryName) =>
  page.locator('.app-address-book-table__row', { hasText: entryName })

/**
 * Opens the entry's view page from its row of the address book list, and
 * waits for the entry's name as its heading.
 * @param {import('@playwright/test').Page} page
 * @param {object} copy The journey's copy, with `pageOf`.
 * @param {string} entryName
 */
async function viewAddressBookEntry(page, copy, entryName) {
  await addressBookEntryRow(page, entryName)
    .getByRole('link', { name: copy.textOf('address-book').table.view })
    .click()
  await expect(
    page.getByRole('heading', { name: entryName, exact: true })
  ).toBeVisible()
}

/**
 * Chooses the address type in the address book list's type filter, and
 * waits for the list to show only entries of that type.
 * @param {import('@playwright/test').Page} page
 * @param {object} copy The journey's copy, with `pageOf`.
 * @param {string} addressType
 */
async function filterAddressBookByType(page, copy, addressType) {
  const words = copy.textOf('address-book')
  const typeSelect = page.getByLabel(words.typeLabel, { exact: true })
  await expect(async () => {
    await typeSelect.selectOption(addressType)
    await expect(page).toHaveURL(new RegExp(`type=${addressType}`), {
      timeout: 1000
    })
  }).toPass()
}

/**
 * The type cells of the address book list's rows.
 * @param {import('@playwright/test').Page} page
 * @returns {import('@playwright/test').Locator}
 */
const addressBookTypeCells = (page) =>
  page.locator('.app-address-book-table__row td:nth-child(2)')

/**
 * Changes the entry's town or city from its view page's Edit, saves the
 * change and waits for the address book.
 * @param {import('@playwright/test').Page} page
 * @param {object} copy The journey's copy, with `pageOf` and `expectHeading`.
 * @param {string} entryName
 * @param {string} townOrCity
 */
async function changeAddressBookEntryTown(page, copy, entryName, townOrCity) {
  const lookupWords = copy.textOf('address-book-lookup')
  await viewAddressBookEntry(page, copy, entryName)
  await page
    .getByRole('button', { name: copy.textOf('address-book-view').edit })
    .click()
  await page
    .getByLabel(lookupWords.manualFields.townOrCity, { exact: true })
    .fill(townOrCity)
  await page.getByRole('button', { name: lookupWords.save.change }).click()
  await copy.expectHeading(page, 'address-book')
}

/**
 * Deletes the entry from its view page's Delete, confirms it and waits for
 * the address book.
 * @param {import('@playwright/test').Page} page
 * @param {object} copy The journey's copy, with `pageOf` and `expectHeading`.
 * @param {string} entryName
 */
async function deleteAddressBookEntry(page, copy, entryName) {
  await viewAddressBookEntry(page, copy, entryName)
  await page
    .getByRole('button', {
      name: copy.textOf('address-book-view').delete
    })
    .click()
  await page
    .getByRole('button', { name: copy.textOf('delete-address').confirm })
    .click()
  await copy.expectHeading(page, 'address-book')
}

module.exports = {
  addressBookEntryRow,
  addressBookTypeCells,
  changeAddressBookEntryTown,
  deleteAddressBookEntry,
  filterAddressBookByType,
  startAddressBookAddress,
  viewAddressBookEntry
}
