const { test, expect } = require('@playwright/test')
const { herokuRouters } = require('./helpers/heroku')

const SERVER_ERROR = 500
const CONVERTED_BASES = ['/entry', '/cross-journey']

test.describe('Heroku routes', () => {
  for (const { basePath, urls } of herokuRouters()) {
    test(`every GET route mounted at ${basePath} answers without a server error`, async ({
      request
    }) => {
      test.setTimeout(urls.length * 2000 + 30000)
      const failures = []

      for (const url of urls) {
        const response = await request.get(url, { maxRedirects: 0 })
        if (response.status() >= SERVER_ERROR) {
          failures.push(`${url} answered ${response.status()}`)
        }
      }

      expect(urls.length).toBeGreaterThan(0)
      expect(failures).toEqual([])
    })
  }

  for (const basePath of CONVERTED_BASES) {
    test(`every POST route mounted at ${basePath} answers an empty form without a server error`, async ({
      request
    }) => {
      const { postUrls } = herokuRouters().find(
        (router) => router.basePath === basePath
      )
      test.setTimeout(postUrls.length * 2000 + 30000)
      const failures = []

      for (const url of postUrls) {
        const response = await request.post(url, {
          form: {},
          maxRedirects: 0
        })
        if (response.status() >= SERVER_ERROR) {
          failures.push(`${url} answered ${response.status()}`)
        }
      }

      expect(postUrls.length).toBeGreaterThan(0)
      expect(failures).toEqual([])
    })
  }
})

test.describe('Heroku index', () => {
  test('serves the stylesheet and client script its layout links to', async ({
    page
  }) => {
    await page.goto('/heroku')

    const assets = await page
      .locator(
        'link[href$="/heroku.css"], script[src$="/heroku/application.js"]'
      )
      .evaluateAll((elements) =>
        elements.map((element) => element.href || element.src)
      )

    expect(assets).toHaveLength(2)
    for (const asset of assets) {
      expect((await page.request.get(asset)).status()).toBe(200)
    }
  })
})
