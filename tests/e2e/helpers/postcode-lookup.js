const cannedTransporter =
  require('../../../app/data/live-animals/happy-path.json').values
    .privateTransporter

const POSTCODE_WITH_ADDRESSES = 'BB4 4AF'

const ADDRESSES_AT_POSTCODE = [
  '14 HOLME VALE, ROSSENDALE',
  'THE BUNGALOW HOLME VALE, HELMSHORE, ROSSENDALE, LANCASHIRE'
]

const POSTCODE_WITHOUT_ADDRESSES = 'BB4 4AA'

const FOUND_ADDRESS_CONTACT = {
  name: cannedTransporter.name,
  email: cannedTransporter.address.email,
  phone: cannedTransporter.address.phone
}

/**
 * Finds the addresses at POSTCODE_WITH_ADDRESSES and continues with the first
 * of them, from the find address page to the page that takes the address.
 * @param {import('@playwright/test').Page} page
 * @param {object} copy The find address words { postcodeLabel, find } and the select words { selectLabel, continue }.
 */
async function chooseFoundAddress(page, copy) {
  await page.getByLabel(copy.postcodeLabel).fill(POSTCODE_WITH_ADDRESSES)
  await page.getByRole('button', { name: copy.find }).click()
  await page.getByLabel(copy.selectLabel).selectOption({
    label: `${ADDRESSES_AT_POSTCODE[0]}, ${POSTCODE_WITH_ADDRESSES}`
  })
  await page.getByRole('button', { name: copy.continue }).click()
}

module.exports = {
  POSTCODE_WITH_ADDRESSES,
  ADDRESSES_AT_POSTCODE,
  POSTCODE_WITHOUT_ADDRESSES,
  FOUND_ADDRESS_CONTACT,
  chooseFoundAddress
}
