const path = require('path')

const WALKTHROUGHS_DIR = path.join(__dirname, '..', '..', '..', '.walkthroughs')
const SITE_DIR = path.join(WALKTHROUGHS_DIR, 'site')
const CONVERSION_CHECK_DIR = path.join(WALKTHROUGHS_DIR, 'conversion-check')

module.exports = { WALKTHROUGHS_DIR, SITE_DIR, CONVERSION_CHECK_DIR }
