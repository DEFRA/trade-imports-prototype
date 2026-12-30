const { expect } = require('@playwright/test')

/** Types into a search box and chooses the result button with the given name. */
async function chooseSearchResult(page, { input, text, resultName }) {
  const result = page.getByRole('button', { name: resultName, exact: true })
  await expect(async () => {
    await input.fill(text)
    await expect(result).toBeVisible({ timeout: 1000 })
  }).toPass()
  await result.click()
}

/** Clicks the toggle until the manual field it reveals is visible. */
async function openManualFields(page, { toggleName, field }) {
  const toggle = page.getByRole('button', { name: toggleName })
  await expect(async () => {
    await toggle.click()
    await expect(field).toBeVisible({ timeout: 1000 })
  }).toPass()
}

module.exports = { chooseSearchResult, openManualFields }
