/** Fills the name and address fields the commercial and private transporter forms share. */
async function fillTransporterAddress(page, fields, values) {
  await page
    .getByLabel(fields.nameOrOrganisation)
    .fill(values.nameOrOrganisation)
  await page.getByLabel(fields.addressLine1).fill(values.addressLine1)
  await page.getByLabel(fields.townOrCity).fill(values.townOrCity)
  await page.getByLabel(fields.postcode).fill(values.postcode)
  await page.getByLabel(fields.email, { exact: true }).fill(values.email)
  await page.getByLabel(fields.phone).fill(values.phone)
}

module.exports = { fillTransporterAddress }
