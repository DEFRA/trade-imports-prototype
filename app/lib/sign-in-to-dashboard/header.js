const { addressOfPage } = require('../converted-heroku/journey-pages')

function importTypeItems(journey, res, words) {
  return [
    {
      text: words.dashboard,
      href: addressOfPage(journey, res.locals.importType)
    },
    { text: words.templates, href: addressOfPage(journey, 'templates') },
    { text: words.addressBook, href: addressOfPage(journey, 'address-book') }
  ]
}

function serviceUpdatesItem(journey, res, words) {
  const unread = res.locals.unreadServiceUpdates.length
  return {
    text: unread ? `${words.serviceUpdates} (${unread})` : words.serviceUpdates,
    href: addressOfPage(journey, 'service-updates')
  }
}

function applyHeaderItems(journey, res, words) {
  if (!res.locals.importType) {
    return
  }
  const items = importTypeItems(journey, res, words)
  if (res.locals.serviceUpdatesOn) {
    items.push(serviceUpdatesItem(journey, res, words))
  }
  res.locals.headerItems = items
}

module.exports = { applyHeaderItems }
