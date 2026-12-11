const SIGN_IN_PATHS = ['/auth/stub-sign-in', '/auth/sign-in']

const redirectAfterSignIn = ({ path: requestPath, location, overlay }) =>
  SIGN_IN_PATHS.includes(requestPath) && location === '/'
    ? overlay.setBase
    : location

module.exports = { redirectAfterSignIn }
