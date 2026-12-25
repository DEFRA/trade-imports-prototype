const { REVIEW_OPTIONS } = require('./notification-pages')
const { findAddressPage, findAddressSelectPage } = require('./find-address')
const { addressBookPageOf } = require('./address-book')
const { addressBookAddPageOf } = require('./address-book-add')
const { addressBookLookupPageOf } = require('./address-book-lookup')
const { addressBookViewPageOf } = require('./address-book-view')
const { deleteAddressPageOf } = require('./delete-address')
const {
  researchRoundNotificationHooksOf
} = require('./research-round-notification-hooks')
const {
  templatesPageOf,
  viewTemplatePageOf,
  createTemplatePageOf,
  deleteTemplatePageOf,
  discardTemplatePage,
  saveTemplatePage,
  useTemplatePageOf,
  changeTemplateSectionPageOf
} = require('./templates')

/**
 * Every page hook of a research round journey keyed by page id: its
 * notification, dashboard and action pages, its templates in CHED references,
 * its address book and its find address pages, with an added transporter
 * returning to the address book.
 * @param {object} options
 * @param {string} options.templateNotificationType - the notification type id a template created from the templates takes, named in the journey's notificationTypeNames
 * @returns {object} the hooks keyed by page id
 */
const researchRoundHooksOf = ({ templateNotificationType }) => {
  const { hooks, actionPages, referenceFormat } =
    researchRoundNotificationHooksOf({
      returnsTransportersToAddressBook: true
    })
  const templateOptions = { referenceFormat }
  const templateNotificationTypeOf = (ctx) => ({
    id: templateNotificationType,
    name: ctx.page.content.text.notificationTypeNames[templateNotificationType]
  })

  return {
    ...hooks,
    'make-template': actionPages.makeTemplatePage,
    'cancel-make-template': actionPages.cancelMakeTemplatePage,
    templates: templatesPageOf(templateOptions),
    'create-template': createTemplatePageOf({
      chosenImportTypeOf: templateNotificationTypeOf
    }),
    'view-template': viewTemplatePageOf(REVIEW_OPTIONS, templateOptions),
    'delete-template': deleteTemplatePageOf(templateOptions),
    'discard-template': discardTemplatePage,
    'save-template': saveTemplatePage,
    'use-template': useTemplatePageOf(REVIEW_OPTIONS, templateOptions),
    'change-template-section': changeTemplateSectionPageOf(
      REVIEW_OPTIONS,
      templateOptions
    ),
    'address-book': addressBookPageOf(),
    'address-book-add': addressBookAddPageOf({
      choosesCategory: true,
      returnsTransportersToAddressBook: true
    }),
    'address-book-lookup': addressBookLookupPageOf({ changesUses: true }),
    'address-book-view': addressBookViewPageOf({ showsUses: true }),
    'delete-address': deleteAddressPageOf({ summarisesAddress: true }),
    'find-address': findAddressPage,
    'find-address-select': findAddressSelectPage
  }
}

module.exports = { researchRoundHooksOf }
