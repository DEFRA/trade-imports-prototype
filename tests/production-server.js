const { testPassword } = require('./production.test-password')

const productionGlobalSetup = require.resolve('./production.global-setup')

const productionWebServerEnv = (port) => ({
  PORT: port,
  NODE_ENV: 'production',
  USE_HTTPS: 'false',
  PASSWORD: testPassword
})

module.exports = { productionGlobalSetup, productionWebServerEnv }
