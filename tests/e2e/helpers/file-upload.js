const { expect } = require('@playwright/test')

/** Attaches a file and waits for the page to show its name. */
async function attachFile(page, { input, file }) {
  await expect(async () => {
    await input.setInputFiles(file)
    await expect(page.getByText(file.name, { exact: true })).toBeVisible({
      timeout: 1000
    })
  }).toPass()
}

module.exports = { attachFile }
