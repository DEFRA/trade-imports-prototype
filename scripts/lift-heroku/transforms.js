const { MissingAnchor, replaceOnce, replaceEvery } = require('./anchors')
const { entryOfFile } = require('./data-map')
const { DATA_TRANSFORMS } = require('./data-transforms')

const CDN_PATTERN =
  /https?:\/\/(?:[a-z.]*\.)?(?:cdn|unpkg|cdnjs|jsdelivr)[a-z.]*\//

const AUTOCOMPLETE_ASSETS = [
  {
    cdn: 'https://cdn.jsdelivr.net/npm/accessible-autocomplete@2.0.4/dist/accessible-autocomplete.min.css',
    local: '/vendor/accessible-autocomplete.min.css'
  },
  {
    cdn: 'https://cdn.jsdelivr.net/npm/accessible-autocomplete@2.0.4/dist/accessible-autocomplete.min.js',
    local: '/vendor/accessible-autocomplete.min.js'
  }
]

const TEMPLATE_REFERENCE =
  /(\{%-?\s*(?:extends|include|import|from)\s+)(["'])([^"']+)\2/g

const KIT_TEMPLATE_PREFIXES = ['govuk/', 'moj/', 'govuk-prototype-kit/']

const LAYOUTS_WITH_HEROKU_ASSETS = [
  'app/views/layouts/main.html',
  'app/views/intro/_base.html'
]

const HEROKU_ASSET_BLOCKS = `{% block stylesheets %}
  {{ super() }}
  <link href="/public/stylesheets/heroku.css" rel="stylesheet" type="text/css" />
{% endblock %}

{% block bodyEnd %}
  {{ super() }}
  <script type="module" src="/public/javascripts/heroku/application.js"></script>
{% endblock %}
`

const useAdapterRouters = (text, file) =>
  replaceOnce({
    transform: 'adapter-require',
    file,
    text,
    anchor: "require('govuk-prototype-kit')",
    replacement: "require('../lib/heroku')"
  })

const requireLiftedFolders = (text, file) =>
  ['data', 'utils', 'lib'].reduce(
    (current, folder) =>
      replaceEvery({
        transform: `lifted-${folder}-requires`,
        file,
        text: current,
        anchor: `require('./${folder}/`,
        replacement:
          folder === 'lib'
            ? "require('../lib/heroku/lifted/"
            : `require('../lib/heroku/lifted/${folder}/`
      }),
    text
  )

const useNamedWildcards = (text, file) =>
  ['get', 'post'].reduce((current, method) => {
    const anchor = `router.${method}('*'`
    return replaceEvery({
      transform: 'named-wildcards',
      file,
      text: current,
      anchor,
      replacement: `router.${method}('/{*splat}'`
    })
  }, text)

const renderPartialsFromHerokuViews = (text, file) =>
  replaceEvery({
    transform: 'app-render-partials',
    file,
    text,
    anchor: "app.render('partials/",
    replacement: "app.render('heroku/partials/"
  })

const EXPORTED_ROUTE_VALUES = [
  'ENTRY_TYPES',
  'ENTRY_TYPE_COOKIE',
  'ENTRY_HIDE_NOTICE_COOKIE',
  'ENTRY_SERVICE_UPDATES_COOKIE',
  'ENTRY_HIDDEN_SERVICE_UPDATES_COOKIE',
  'ENTRY_SERVICE_UPDATES',
  'readCookie',
  'applyEntryType',
  'getEntryChooseNoticeLocals',
  'getHiddenEntryServiceUpdateIds',
  'paginateEntryServiceUpdates'
]

const refuseMissingValue = ({ text, file, name }) => {
  if (!new RegExp(`(?:const|function)\\s+${name}\\b`).test(text)) {
    throw new MissingAnchor('export-mount', file, name)
  }
}

const exportMount = (text, file) => {
  EXPORTED_ROUTE_VALUES.forEach((name) =>
    refuseMissingValue({ text, file, name })
  )
  const anchor = 'mountDesignRelease1BuiltVersion(govukPrototypeKit, router)'
  return replaceOnce({
    transform: 'export-mount',
    file,
    text,
    anchor,
    replacement: `${anchor}\n\nmodule.exports = Object.assign(govukPrototypeKit.mount, {\n  ${EXPORTED_ROUTE_VALUES.join(',\n  ')}\n})`
  })
}

const pointVersionMountAtHerokuViews = (text, file) =>
  replaceOnce({
    transform: 'version-mount-views-root',
    file,
    text,
    anchor: "path.join(__dirname, '..', 'views')",
    replacement: "path.join(__dirname, '..', '..', '..', 'views', 'heroku')"
  })

const restoreRootBeforeSessionSave = (text, file) => {
  const anchor = '    const originalEnd = res.end\n'
  return replaceOnce({
    transform: 'version-mount-save-restore',
    file,
    text,
    anchor,
    replacement: `    if (typeof req.session.save === 'function') {
      const originalSave = req.session.save.bind(req.session)

      req.session.save = function saveWithVersionSessionRoot (...args) {
        restoreVersionSessionRoot(req)
        return originalSave(...args)
      }
    }

${anchor}`
  })
}

const isKitTemplate = (target) =>
  KIT_TEMPLATE_PREFIXES.some((prefix) => target.startsWith(prefix))

const referToHerokuViews = (text) =>
  text.replace(TEMPLATE_REFERENCE, (whole, head, quote, target) =>
    isKitTemplate(target) ? whole : `${head}${quote}heroku/${target}${quote}`
  )

const addHerokuAssetsToLayout = (text, file) => {
  const extendsLine = text.match(/\{%-?\s*extends\s+[^%]+%\}\s*\n/)
  if (!extendsLine) {
    throw new MissingAnchor('layout-assets', file, 'an extends line')
  }
  return text.replace(
    extendsLine[0],
    () => `${extendsLine[0]}\n${HEROKU_ASSET_BLOCKS}`
  )
}

const vendorAutocomplete = (text) =>
  AUTOCOMPLETE_ASSETS.reduce(
    (current, { cdn, local }) => current.split(cdn).join(local),
    text
  )

const importGovukFrontendBase = (text) =>
  `@import "node_modules/govuk-frontend/dist/govuk/base";\n${text}`

const EXPERIMENT_COMMENT_BLOCK =
  /^\/\/ Experimental "address types added as you use them":.*\n(?:\/\/.*\n)*/gm

const dropExperimentCommentsFromSass = (text, file) => {
  const blocks = text.match(EXPERIMENT_COMMENT_BLOCK)
  if (!blocks) {
    throw new MissingAnchor(
      'drop-experiment-comments',
      file,
      '"address types added as you use them" comment'
    )
  }
  return [...new Set(blocks)].reduce(
    (current, block) =>
      replaceEvery({
        transform: 'drop-experiment-comments',
        file,
        text: current,
        anchor: block,
        replacement: ''
      }),
    text
  )
}

const refuseCdn = (text, file) => {
  const found = text.match(CDN_PATTERN)
  if (found) {
    throw new Error(`Lifted view ${file} still loads ${found[0]} from a CDN`)
  }
  return text
}

const transformNamedBy = (dataEntry, from) => {
  const transform = DATA_TRANSFORMS[dataEntry.transform]
  if (!transform) {
    throw new Error(
      `The data map names the transform ${dataEntry.transform} for ${from}, but data-transforms has none by that name`
    )
  }
  return transform
}

const textTransformsFor = ({ kind, from }) => {
  if (kind === 'routes') {
    return [
      useAdapterRouters,
      requireLiftedFolders,
      useNamedWildcards,
      renderPartialsFromHerokuViews,
      exportMount
    ]
  }
  if (kind === 'script' && from === 'app/lib/version-mount.js') {
    return [pointVersionMountAtHerokuViews, restoreRootBeforeSessionSave]
  }
  const dataEntry = kind === 'script' ? entryOfFile(from) : undefined
  if (dataEntry?.transform) {
    return [transformNamedBy(dataEntry, from)]
  }
  if (kind === 'view') {
    return [
      referToHerokuViews,
      ...(LAYOUTS_WITH_HEROKU_ASSETS.includes(from)
        ? [addHerokuAssetsToLayout]
        : []),
      vendorAutocomplete,
      refuseCdn
    ]
  }
  if (kind === 'sass') {
    return [dropExperimentCommentsFromSass, importGovukFrontendBase]
  }
  return []
}

const transformText = ({ text, kind, from }) =>
  textTransformsFor({ kind, from }).reduce(
    (current, transform) => transform(current, from),
    text
  )

module.exports = { transformText, MissingAnchor }
