// From DEFRA/content-driven-prototype and DEFRA/nrf-prototypes (MIT/OGL, see LICENSES/)
/**
 * Mock sign in hooks. Any email, user ID and password are accepted: signing
 * in, or finishing creating sign in details or registering a Defra account,
 * puts a mock `account` in the session, and the sign-out route takes it away
 * again.
 *
 * The account: { email, fullName, organisation }. The name is the one typed
 * on the Government Gateway name page, else the research participant's, else
 * a stand-in. Options:
 *   account(account, data)  → the account to keep, to add what the journey
 *                             needs (an account type picked from the email,
 *                             say)
 *   clears                  more session keys to forget on sign out
 *   signOutTo               page id to land on after signing out (start)
 *   registersDefraAccount   an email with "new" in it signs in to an account
 *                           with `needsDefraAccount` set
 */

const { participantOf } = require('./research')
const { interpolate } = require('./journey-engine/markdown')

const STAND_IN_NAME = 'Sam Smith'
const FIXTURE_BUSINESS = 'Fenland Homes'

const SIGN_IN_KEYS = [
  'account',
  'signInEmail',
  'mobileNumber',
  'securityCodeMethod',
  'governmentGatewayName',
  'governmentGatewayUserId',
  'defraAccountType',
  'defraName',
  'defraTelephone',
  'defraPostcode',
  'defraAddress',
  'defraAddressManual',
  'defraMemorableWord',
  'defraTradingUk',
  'defraHasCrn',
  'defraCrn',
  'defraBusinessContact',
  'defraAccountCreated',
  'defraContactSupportId'
]

const emailLocalPart = (email) =>
  String(email || '')
    .trim()
    .toLowerCase()
    .split('@')[0]

function mintContactSupportId(now = new Date()) {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const pick = (chars) => chars[Math.floor(Math.random() * chars.length)]
  const digits = (n) =>
    Array.from({ length: n }, () => pick('0123456789')).join('')
  const block = () => `${pick(letters)}${digits(1)}`
  const month = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`
  return `BA${month}-${block()}-${digits(4)}-${block()}-${digits(4)}`
}

function registeredAccount(data) {
  const name = data.defraName || {}
  const fullName = [name.firstName, name.lastName].filter(Boolean).join(' ')
  const participant = participantOf(data)
  const account = {
    ...data.account,
    needsDefraAccount: false,
    fullName: fullName || participant.fullName || data.account?.fullName
  }
  if (data.defraAccountType === 'business') {
    account.businessName = participant.organisation || FIXTURE_BUSINESS
  }
  return account
}

const defraName = {
  get(ctx, model) {
    const { data } = ctx
    const participant = participantOf(data)
    if (!ctx.preview && !data.defraName && participant.fullName) {
      model.data = {
        ...data,
        defraName: {
          firstName: participant.firstName,
          lastName: participant.lastName
        }
      }
    }
  }
}

const forgetManualAddress = {
  process(ctx) {
    delete ctx.data.defraAddressManual
  }
}

const defraAddressManual = {
  process(ctx) {
    const { data } = ctx
    const address = data.defraAddressManual || {}
    data.defraAddress = [
      address.addressLine1,
      address.addressLine2,
      address.town,
      address.county,
      address.postcode
    ]
      .filter(Boolean)
      .join(', ')
  }
}

const defraChooseOrganisation = {
  process(ctx, value) {
    const { data, page } = ctx
    const options = (page.content && page.content.options) || []
    const chosen = options.find(
      (option) => String(option.value) === String(value)
    )
    if (chosen && data.account) {
      data.account.organisationName = interpolate(chosen.label, data, {
        escape: false
      }).trim()
    }
  }
}

const defraCompleteRegistration = {
  process(ctx) {
    const { data } = ctx
    data.account = registeredAccount(data)
    data.defraAccountCreated = 'Yes'
    data.defraContactSupportId = mintContactSupportId()
  }
}

function mintGatewayUserId() {
  const digits = []
  for (let i = 0; i < 12; i += 1) {
    digits.push(Math.floor(Math.random() * 10))
  }
  return digits.join('').match(/\d{2}/g).join(' ')
}

function mockSignIn(options = {}) {
  const customise = options.account || ((account) => account)
  const clears = SIGN_IN_KEYS.concat(options.clears || [])
  const signOutTo = options.signOutTo || 'start'

  function signIn(data, email, name) {
    const participant = participantOf(data)
    const account = {
      email: String(email || '').trim(),
      fullName:
        String(name || '').trim() || participant.fullName || STAND_IN_NAME,
      organisation: participant.organisation || undefined
    }
    if (options.registersDefraAccount) {
      account.needsDefraAccount = emailLocalPart(email).includes('new')
    }
    data.account = customise(account, data) || account
  }

  return {
    routes(router, journey) {
      const routes = { SIGN_OUT: `${journey.basePath}/sign-out` }
      router.get(routes.SIGN_OUT, (req, res) => {
        const data = (req.session && req.session.data) || {}
        for (const key of clears) {
          delete data[key]
        }
        res.redirect(`${journey.basePath}/${signOutTo}`)
      })
      return routes
    },

    // One Login: the email is the account; the password is never kept (the
    // field is named _password, so the kit does not store it either)
    'one-login-password': {
      process(ctx) {
        delete ctx.data._password
        signIn(ctx.data, ctx.data.signInEmail)
      }
    },
    'one-login-created': {
      process(ctx) {
        signIn(ctx.data, ctx.data.signInEmail)
      }
    },

    // Government Gateway: the user ID stands in for the email. Nothing typed
    // on the page is kept (remember: false), so it arrives as `value`, keyed
    // by the field name `_user-id` in camelCase
    'government-gateway-sign-in': {
      process(ctx, value) {
        signIn(ctx.data, (value && value._userId) || '')
      }
    },

    // The name box starts with the research participant's name, until the
    // participant types one. Only the page's copy of the data is filled in,
    // so nothing is kept until the form is submitted
    'government-gateway-name': {
      get(ctx, model) {
        const { data } = ctx
        const participant = participantOf(data)
        if (
          !ctx.preview &&
          !data.governmentGatewayName &&
          participant.fullName
        ) {
          model.data = { ...data, governmentGatewayName: participant.fullName }
        }
      }
    },

    // Creating sign in details ends on the user ID page: the ID is minted
    // when the page opens and Continue signs in under the name given
    'government-gateway-user-id': {
      load(ctx) {
        if (!ctx.preview && !ctx.data.governmentGatewayUserId) {
          ctx.data.governmentGatewayUserId = mintGatewayUserId()
        }
      },
      process(ctx) {
        const { data } = ctx
        signIn(data, data.signInEmail, data.governmentGatewayName)
      }
    },

    'defra-name': defraName,
    'defra-select-address': forgetManualAddress,
    'defra-address-manual': defraAddressManual,
    'defra-choose-organisation': defraChooseOrganisation,
    'defra-check-answers': defraCompleteRegistration,
    'defra-business-check-answers': defraCompleteRegistration
  }
}

module.exports = {
  mockSignIn,
  SIGN_IN_KEYS,
  STAND_IN_NAME
}
