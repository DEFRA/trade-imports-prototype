const { expect } = require('@playwright/test')
const AxeBuilder = require('@axe-core/playwright').default

/**
 * Fails when axe finds an accessibility violation on the open page, naming
 * the page and each rule that failed. `rules`, when given, limits the check
 * to those axe rule ids.
 */
async function expectNoAxeViolations(page, { rules } = {}) {
  const builder = new AxeBuilder({ page })
  const { violations } = await (
    rules ? builder.withRules(rules) : builder
  ).analyze()
  const failures = violations.map(
    (violation) =>
      `${violation.id}: ${violation.nodes
        .map((node) => node.target.join(' '))
        .join(', ')}`
  )
  expect(failures, `axe violations on ${page.url()}`).toEqual([])
}

module.exports = { expectNoAxeViolations }
