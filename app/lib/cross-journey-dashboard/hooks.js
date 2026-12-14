const { convertVersion } = require('../heroku/converted-versions')

const converted = convertVersion({
  journeyId: 'cross-journey-dashboard',
  basePath: '/cross-journey',
  table: [
    { path: '/', page: 'home' },
    {
      path: '/templates/create',
      page: 'create-template',
      methods: ['GET', 'POST']
    },
    {
      path: '/templates/discard',
      page: 'discard-template',
      methods: ['GET', 'POST']
    },
    {
      path: '/templates/:templateId/delete',
      page: 'delete-template',
      methods: ['GET', 'POST']
    },
    { path: '/templates/:templateId', page: 'view-template' }
  ]
})
const viaHeroku = converted.viaHeroku()

module.exports = converted.withHooks({
  home: viaHeroku,
  'live-animals': viaHeroku,
  'germinal-products': viaHeroku,
  actions: viaHeroku,
  changes: viaHeroku,
  inspection: viaHeroku,
  templates: viaHeroku,
  'create-template': viaHeroku,
  'view-template': viaHeroku,
  'delete-template': viaHeroku,
  'discard-template': viaHeroku
})
