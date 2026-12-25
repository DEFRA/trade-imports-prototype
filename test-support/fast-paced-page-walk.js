const { chromium } = require('@playwright/test')
const { createPace } = require('../scripts/walkthrough/human-pace')
const { PACES } = require('../scripts/walkthrough/pace')
const { createWalk } = require('../scripts/walkthrough/steps')

/**
 * Opens a real browser page holding `content`, runs `body` with a fast-paced
 * walk on that page, and closes the browser whether `body` passes or throws.
 * The walk's test info holds an empty annotations list.
 */
async function withFastPacedWalk(content, body) {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage()
    await page.setContent(content)
    const testInfo = { annotations: [] }
    return await body(
      createWalk({ page, testInfo, pace: createPace(page, PACES.fast) })
    )
  } finally {
    await browser.close()
  }
}

module.exports = { withFastPacedWalk }
