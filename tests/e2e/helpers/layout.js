const { expect } = require('@playwright/test')

const MOBILE_VIEWPORT = { width: 390, height: 844 }

/**
 * The bounding box of the first element `locator` matches, failing when it
 * is not laid out.
 */
async function boxOf(locator) {
  const box = await locator.first().boundingBox()
  expect(box, `a laid-out element for ${locator}`).not.toBeNull()
  return box
}

/**
 * Fails when the open page is wider than its viewport, so it scrolls
 * sideways.
 */
async function expectNoSidewaysScroll(page) {
  const { scrollWidth, viewportWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    viewportWidth: window.innerWidth
  }))

  expect(scrollWidth, `the width of ${page.url()}`).toBeLessThanOrEqual(
    viewportWidth
  )
}

/**
 * Fails unless `inner` lies inside the left and right edges of `outer`.
 */
async function expectWithinWidthOf(inner, outer) {
  const innerBox = await boxOf(inner)
  const outerBox = await boxOf(outer)

  expect(innerBox.x).toBeGreaterThanOrEqual(outerBox.x)
  expect(innerBox.x + innerBox.width).toBeLessThanOrEqual(
    outerBox.x + outerBox.width + 0.5
  )
}

module.exports = {
  MOBILE_VIEWPORT,
  boxOf,
  expectNoSidewaysScroll,
  expectWithinWidthOf
}
