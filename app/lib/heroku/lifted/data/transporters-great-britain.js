// Example commercial transporters approved by APHA and based in Great Britain.
// Only shown in the Design release 2.1 transporter redesign, where they
// replace most of the overseas commercial examples in transporters.js.
const buildExampleTransporterDetails = require('./transporter-example-details')

const greatBritainTransporter = (transporter) => ({
  type: 'Commercial',
  status: 'Approved',
  statusTagClass: 'govuk-tag--green',
  approvedBy: 'Great Britain',
  details: buildExampleTransporterDetails(transporter, 'United Kingdom'),
  ...transporter
})

const transporters = [
  {
    id: 'pennine-livestock-haulage',
    name: 'Pennine Livestock Haulage Ltd',
    address: 'Unit 3, Gargrave Road Industrial Estate, Skipton, North Yorkshire, BD23 1UD',
    approvalNumber: 'UK/SKIPTON/T2/00094001',
    telephone: '01632 960142',
    email: 'office@penninehaulage.example.com'
  },
  {
    id: 'borders-animal-transport',
    name: 'Borders Animal Transport Ltd',
    address: '18 Edinburgh Road, Kelso, Scottish Borders, TD5 7EN',
    approvalNumber: 'UK/KELSO/T1/00094002',
    telephone: '01632 960157',
    email: 'info@bordersanimaltransport.example.com'
  },
  {
    id: 'cambrian-stock-movers',
    name: 'Cambrian Stock Movers Ltd',
    address: 'Llanfair Road, Welshpool, Powys, SY21 7BE',
    approvalNumber: 'UK/WELSHPOOL/T2/00094003',
    telephone: '01632 960163',
    email: 'enquiries@cambrianstock.example.com'
  },
  {
    id: 'exe-valley-hauliers',
    name: 'Exe Valley Hauliers Ltd',
    address: '6 Marsh Barton Road, Exeter, Devon, EX2 8NU',
    approvalNumber: 'UK/EXETER/T1/00094004',
    telephone: '01632 960178',
    email: 'transport@exevalley.example.com'
  }
].map(greatBritainTransporter)

// The overseas commercial examples these replace in the redesign
const replacedTransporterIds = [
  'yusen-logistics-romania',
  'danish-meat-export',
  'portuguese-livestock'
]

module.exports = { transporters, replacedTransporterIds }
