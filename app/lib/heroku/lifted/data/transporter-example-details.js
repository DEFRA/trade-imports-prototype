// Builds the address lines shown on "View details" from an example
// transporter's one-line address: "line 1, [line 2,] town, county, postcode"
module.exports = function buildExampleTransporterDetails (transporter, country) {
  const parts = String(transporter.address || '').split(',').map((part) => part.trim()).filter(Boolean)

  return {
    nameOrOrganisation: transporter.name,
    addressLine1: parts[0] || '',
    addressLine2: parts.slice(1, parts.length - 3).join(', '),
    townOrCity: parts[parts.length - 3] || '',
    county: parts[parts.length - 2] || '',
    postcode: parts[parts.length - 1] || '',
    country,
    email: transporter.email || '',
    phone: transporter.telephone || ''
  }
}
