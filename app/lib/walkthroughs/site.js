const path = require('path')

const WALKTHROUGHS_DIR = path.join(__dirname, '..', '..', '..', '.walkthroughs')
const SITE_DIR = path.join(WALKTHROUGHS_DIR, 'site')

module.exports = { WALKTHROUGHS_DIR, SITE_DIR }
