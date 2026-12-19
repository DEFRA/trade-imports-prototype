// Example commercial transporters authorised by DAERA in Northern Ireland.
// Only shown in the Design release 2.1 transporter redesign.
const buildExampleTransporterDetails = require('./transporter-example-details')

const northernIrelandTransporter = (transporter) => ({
  type: 'Commercial',
  status: 'Approved',
  statusTagClass: 'govuk-tag--green',
  approvedBy: 'Northern Ireland',
  details: buildExampleTransporterDetails(transporter, 'Northern Ireland'),
  ...transporter
})

module.exports = [
  {
    id: 'lagan-valley-livestock-haulage',
    name: 'Lagan Valley Livestock Haulage Ltd',
    address: '14 Ballinderry Road, Lisburn, County Antrim, BT28 2SA',
    approvalNumber: 'UK/LISBURN/T1/00093001',
    telephone: '028 9649 6014',
    email: 'office@laganvalleyhaulage.example.com'
  },
  {
    id: 'mourne-livestock-transport',
    name: 'Mourne Livestock Transport Ltd',
    address: '32 Rathfriland Road, Newry, County Down, BT34 1LD',
    approvalNumber: 'UK/NEWRY/T2/00093002',
    telephone: '028 9649 6027',
    email: 'info@mournelivestock.example.com'
  },
  {
    id: 'causeway-coast-hauliers',
    name: 'Causeway Coast Hauliers Ltd',
    address: 'Unit 5, Loughanhill Industrial Estate, Coleraine, County Londonderry, BT52 2NR',
    approvalNumber: 'UK/COLERAINE/T1/00093003',
    telephone: '028 9649 6035',
    email: 'transport@causewayhauliers.example.com'
  },
  {
    id: 'erne-agri-transport',
    name: 'Erne Agri Transport',
    address: '7 Tempo Road, Enniskillen, County Fermanagh, BT74 6HR',
    approvalNumber: 'UK/ENNISKILLEN/T2/00093004',
    telephone: '028 9649 6048',
    email: 'bookings@erneagri.example.com'
  },
  {
    id: 'sperrin-livestock-services',
    name: 'Sperrin Livestock Services Ltd',
    address: '21 Gortin Road, Omagh, County Tyrone, BT79 7HX',
    approvalNumber: 'UK/OMAGH/T1/00093005',
    telephone: '028 9649 6052',
    email: 'office@sperrinlivestock.example.com'
  }
].map(northernIrelandTransporter)
