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

/** Fills the upload-documents page's reference, type and date of issue. */
async function fillDocumentDetails(page, words, { reference, typeText }) {
  await page.getByLabel(words.documentReference.label).fill(reference)
  await page
    .getByLabel(words.documentTypes.label)
    .selectOption({ label: typeText })
  await page.getByLabel(words.dateOfIssue.label).fill('1/3/2026')
}

/** Adds a document on the upload-documents page and waits for its row in the table. */
async function uploadDocument(page, words, { reference, typeText, fileName }) {
  await fillDocumentDetails(page, words, { reference, typeText })
  await attachFile(page, {
    input: page.getByLabel(words.attachment.label),
    file: {
      name: fileName,
      mimeType: 'application/pdf',
      buffer: Buffer.from(fileName)
    }
  })
  await page.getByRole('button', { name: words.saveAndAddAnother }).click()
  await expect(
    page.getByRole('cell', { name: reference, exact: true })
  ).toBeVisible()
}

module.exports = { attachFile, fillDocumentDetails, uploadDocument }
