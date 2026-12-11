const crypto = require('crypto')

const testPassword =
  process.env.PROTOTYPE_TEST_PASSWORD || crypto.randomBytes(12).toString('hex')

module.exports = { testPassword }
