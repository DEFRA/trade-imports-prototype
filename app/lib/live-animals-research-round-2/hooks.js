const { REVIEW_OPTIONS } = require('../converted-heroku/notification-pages')
const {
  findAddressPage,
  findAddressSelectPage
} = require('../converted-heroku/find-address')
const { addressBookPageOf } = require('../converted-heroku/address-book')
const { addressBookAddPageOf } = require('../converted-heroku/address-book-add')
const {
  addressBookLookupPageOf
} = require('../converted-heroku/address-book-lookup')
const {
  addressBookViewPageOf
} = require('../converted-heroku/address-book-view')
const { deleteAddressPageOf } = require('../converted-heroku/delete-address')
const {
  researchRoundNotificationHooksOf
} = require('../converted-heroku/research-round-notification-hooks')
const {
  templatesPageOf,
  viewTemplatePageOf,
  createTemplatePageOf,
  deleteTemplatePageOf,
  discardTemplatePage,
  saveTemplatePage,
  useTemplatePageOf,
  changeTemplateSectionPageOf
} = require('../converted-heroku/templates')

const liveAnimalsImportTypeOf = (ctx) => ({
  id: 'live-animals',
  name: ctx.page.content.text.notificationTypeNames['live-animals']
})

const { hooks, actionPages, referenceFormat } =
  researchRoundNotificationHooksOf({
    returnsTransportersToAddressBook: true
  })

const templateOptions = { referenceFormat }

module.exports = {
  ...hooks,
  'make-template': actionPages.makeTemplatePage,
  'cancel-make-template': actionPages.cancelMakeTemplatePage,
  templates: templatesPageOf(templateOptions),
  'create-template': createTemplatePageOf({
    chosenImportTypeOf: liveAnimalsImportTypeOf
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
