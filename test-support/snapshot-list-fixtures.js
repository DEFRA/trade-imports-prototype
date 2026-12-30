const addressBookRecord = (id, roles) => ({
  id,
  name: id.toUpperCase(),
  roles,
  address: {
    addressLine1: '1 Road',
    townOrCity: 'Town',
    postcode: 'AB1 2CD',
    country: 'France',
    phone: '01632 960000',
    email: `${id}@example.com`
  }
})

const commercialTransporter = {
  id: 'c-1',
  type: 'Commercial',
  status: 'Approved',
  name: 'Commercial Haulier',
  approvalNumber: 'ES-T2-1',
  address: {
    addressLine1: '3 Street',
    addressLine2: '1040 Brussels',
    country: 'Belgium'
  }
}

module.exports = { addressBookRecord, commercialTransporter }
