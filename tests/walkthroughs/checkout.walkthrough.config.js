const path = require('path')
const checkoutConfig = require('../base/checkout.playwright.config')
const { PACES } = require('../../scripts/walkthrough/pace')
const { walkthroughResultsDir } = require('../../playwright.shared')

const OUTPUT_DIR = path.join(walkthroughResultsDir(), 'checkout-smoke')

module.exports = {
  ...checkoutConfig,
  outputDir: OUTPUT_DIR,
  use: {
    ...checkoutConfig.use,
    video: 'on',
    trace: 'on',
    launchOptions: { slowMo: PACES.human.beforePressMs }
  }
}
