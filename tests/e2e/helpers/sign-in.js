const { copyOf } = require('./journey')

/**
 * Signing in through the shared mock providers (content/shared/one-login/,
 * government-gateway/ and defra-id/), for any journey that lists their pages
 * and starts its sign in at a `sign-in-method` page.
 *
 *   const { chooseSignIn, signInWithOneLogin } = signInOf('renew-juggling-licence')
 *   await chooseSignIn(page, 'one-login')
 */
function signInOf(journeyId) {
  const { base, answer, fillAnswer, fillField, submit, act, expectOnPage } =
    copyOf(journeyId)

  async function chooseSignIn(page, method) {
    await page.goto(`${base}/sign-in-method`)
    await answer(page, 'sign-in-method', method)
    await submit(page, 'sign-in-method')
  }

  async function signInWithOneLogin(page, email) {
    await chooseSignIn(page, 'one-login')
    await expectOnPage(page, 'one-login-start')
    await act(page, 'one-login-start', 'secondary')
    await fillAnswer(page, 'one-login-email', email)
    await submit(page, 'one-login-email')
    await fillAnswer(page, 'one-login-password', 'anything')
    await submit(page, 'one-login-password')
  }

  async function registerDefraAccount(page, { email, name }) {
    await signInWithOneLogin(page, email)
    await expectOnPage(page, 'defra-register')
    await submit(page, 'defra-register')
    await submit(page, 'defra-terms')
    await submit(page, 'defra-what-we-need')
    await answer(page, 'defra-registration-type', 'individual')
    await submit(page, 'defra-registration-type')
    await fillField(page, 'defra-name', 'first-name', name.firstName)
    await fillField(page, 'defra-name', 'last-name', name.lastName)
    await submit(page, 'defra-name')
    await fillField(page, 'defra-telephone', 'telephone-number', '07700 900000')
    await submit(page, 'defra-telephone')
    await fillField(page, 'defra-postcode', 'postcode', 'SW1A 1AA')
    await submit(page, 'defra-postcode')
    await answer(page, 'defra-select-address', 0)
    await submit(page, 'defra-select-address')
    await fillField(page, 'defra-memorable-word', 'memorable-word', 'puffin')
    await fillField(page, 'defra-memorable-word', 'hint-question', 'A bird')
    await submit(page, 'defra-memorable-word')
    await submit(page, 'defra-check-answers')
    await expectOnPage(page, 'defra-registered-individual')
  }

  return { chooseSignIn, signInWithOneLogin, registerDefraAccount }
}

module.exports = { signInOf }
