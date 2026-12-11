const { testPassword } = require('./production.test-password')

module.exports = async function globalSetup() {
  process.env.PROTOTYPE_TEST_PASSWORD = testPassword
}
