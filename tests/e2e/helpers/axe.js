const { expect } = require('@playwright/test')
const AxeBuilder = require('@axe-core/playwright').default

/**
 * Fails when axe finds an accessibility violation on the open page, naming
 * the page and each rule that failed.
 */
async function expectNoAxeViolations(page) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  const failures = violations.map(
    (violation) =>
      `${violation.id}: ${violation.nodes
        .map((node) => node.target.join(' '))
        .join(', ')}`
  )
  expect(failures, `axe violations on ${page.url()}`).toEqual([])
}

module.exports = { expectNoAxeViolations }
