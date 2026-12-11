const { test, expect } = require('@playwright/test')
const fs = require('fs')
const path = require('path')
const { copyOf } = require('./helpers/journey')

const copy = copyOf('trade-imports-example')
const { base, heading } = copy

function headingInPlainView(viewFile) {
  const html = fs.readFileSync(
    path.join(__dirname, '../../app/views/trade-imports-example', viewFile),
    'utf8'
  )
  return html.match(/<h1[^>]*>([^<]+)<\/h1>/)[1].trim()
}

const pagesByType = [
  { type: 'a content page', url: `${base}/start`, h1: heading('start') },
  { type: 'a custom page', url: `${base}/hub`, h1: heading('hub') },
  {
    type: 'a plain Kit page',
    url: `${base}/plain`,
    h1: headingInPlainView('plain.html')
  }
]

test.describe('page types in one journey', () => {
  for (const { type, url, h1 } of pagesByType) {
    test(`${type} opens with its heading`, async ({ page }) => {
      const response = await page.goto(url)

      expect(response.status()).toBe(200)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(h1)
    })
  }
})
