const { addressOfPage } = require('../converted-heroku/journey-pages')

const SECTION_QUERY_NAME = 'section'

const pickerAddressOfSection = (journey, sectionId) =>
  addressOfPage(journey, 'consignment-address-select', {
    [SECTION_QUERY_NAME]: sectionId
  })

module.exports = { SECTION_QUERY_NAME, pickerAddressOfSection }
