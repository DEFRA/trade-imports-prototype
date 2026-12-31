// From DEFRA/content-driven-prototype and DEFRA/nrf-prototypes (MIT/OGL, see LICENSES/)

const { ZipArchive } = require('archiver')
const govukPrototypeKit = require('govuk-prototype-kit')
const { LAYOUT_LIBRARY_PATH } = require('./vendor')
const {
  loadJourney,
  getEdges,
  journeySections,
  exportSections,
  toMermaid,
  toFlowJson,
  isQuestionType,
  previewVariants,
  copyVariants,
  journeyScenarios,
  previewData,
  sampleVia,
  previewErrorStates,
  captureScreens,
  captureScreen,
  canExportScreens,
  VIEWPORTS,
  pageHandoff,
  journeyHandoffs,
  canMarkHandoffs,
  handoffMark,
  setHandoff,
  committedHandoff,
  today,
  againNote,
  pageSnapshotMarks
} = require('../lib/journey-engine')
const {
  loadJourneyForToolsPage
} = require('../lib/load-journey-for-tools-page')
const {
  journeySource,
  journeyNotBuiltYet,
  journeyRealChanges,
  NOT_WORKED_OUT_BEHIND
} = require('../lib/journey-engine/snapshot-record')
const { withHandoffState } = require('../lib/journey-engine/handoff-state')
const { getFamilies } = require('../config/shared/journeys')
const { getPath } = require('../lib/journey-engine/expressions')
const {
  VARIANT_PARAM,
  COPY_PARAM,
  PREVIEW_COPY_PARAM
} = require('../lib/journey-engine/preview-params')

function publicBaseUrl(req) {
  const base =
    process.env.PUBLIC_BASE_URL || `${req.protocol}://${req.get('host')}`
  return base.replace(/\/$/, '')
}

function pageView(page, journey, via, layout) {
  const variants = previewVariants(page)
  const viaOfState = (variantId) =>
    layout && via && variants.length > 0
      ? sampleVia(layout, page.id, previewData(journey, page, variantId))
      : null
  return {
    via: viaOfState() || via || '',
    id: page.id,
    path: page.path,
    type: page.type,
    heading: page.content.heading,
    isQuestion: isQuestionType(page.type),
    isCustom: page.type === 'custom',
    isExit: !(page.next && page.next.length),
    variants: variants.map((variant) => ({
      ...variant,
      via: viaOfState(variant.id)
    })),
    copies: copyVariants(page),
    compareUrl: copyVariants(page).length
      ? `/tools/journeys/${journey.id}/compare/${page.id}`
      : null,
    errorStates: previewErrorStates(page),
    shared: page.shared,
    contentFile: page.contentFile,
    handoff: pageHandoff(journey, page),
    handoffMark: handoffMark(journey, page),
    snapshotMarks: pageSnapshotMarks(journey.id, page.id)
  }
}

function externalView(entry) {
  return {
    via: entry.via || '',
    id: entry.id,
    path: entry.path,
    heading: entry.heading,
    external: true
  }
}

function groupView(page, via) {
  return {
    via: via || '',
    id: page.id,
    path: page.path,
    title: page.groupTitle,
    count: page.groupCount,
    group: true
  }
}

function levelViews(levels, journey, layout) {
  return levels.map((row) => ({
    unreachable: Boolean(row.unreachable),
    pages: row.pages.map((entry) => {
      if (entry.external) {
        return externalView(entry)
      }
      const page = journey.byId.get(entry.id)
      return page.type === 'group'
        ? groupView(page, entry.via)
        : pageView(page, journey.source || journey, entry.via, layout)
    })
  }))
}

function scenarioViews(journey) {
  const columns = [].concat(
    (journey.scenarios && journey.scenarios.columns) || []
  )
  return journeyScenarios(journey).map((entry) => {
    const page = journey.byId.get(entry.id)
    const shown = columns.filter(
      (column) => !column.pages || [].concat(column.pages).includes(page.id)
    )
    const valuesOf = (data) =>
      shown.map((column) => {
        const value = getPath(data, column.key)
        return value === undefined || value === null ? '' : String(value)
      })
    const copyPage = (id) =>
      page.copyVariants.find((variant) => variant.id === id).page
    return {
      ...entry,
      columns: shown.map((column) => column.label),
      standard: {
        ...entry.standard,
        values: valuesOf(previewData(journey, page))
      },
      samples: entry.samples.map((sample) => ({
        ...sample,
        values: valuesOf(previewData(journey, page, sample.id))
      })),
      copies: entry.copies.map((copy) => ({
        ...copy,
        values: valuesOf(previewData(journey, copyPage(copy.id)))
      }))
    }
  })
}

function ticked(value) {
  return [].concat(value).includes('1')
}

function homeUrl(journey) {
  const family = (journey.homepage || {}).family
  const known = getFamilies().some((entry) => entry.id === family)
  return `/#${known ? family : 'other'}`
}

const createToolsRouter = ({ snapshotsDir, contentDir } = {}) => {
  const router = govukPrototypeKit.requests.setupRouter()

  router.get('/tools/journeys', (req, res) => {
    res.redirect('/')
  })

  router.get('/tools/journeys/:journey', (req, res) => {
    const journey = loadJourneyForToolsPage(req, res, { contentDir })
    if (!journey) {
      return
    }
    const sections = journeySections(journey)
    const collapsed = { byId: new Map(), source: journey }
    for (const row of sections.main.levels) {
      for (const entry of row.pages) {
        if (!entry.external && !collapsed.byId.has(entry.id)) {
          collapsed.byId.set(entry.id, journey.byId.get(entry.id))
        }
      }
    }
    for (const page of sections.main.graph.nodes) {
      if (page.kind === 'group') {
        collapsed.byId.set(page.id, {
          id: page.id,
          path: page.path,
          type: 'group',
          groupTitle: sections.groups.find((g) => `group:${g.id}` === page.id)
            .title,
          groupCount: sections.groups.find((g) => `group:${g.id}` === page.id)
            .count
        })
      }
    }
    const levels = levelViews(
      sections.main.levels,
      collapsed,
      sections.main.journey
    )
    const groups = sections.groups.map((group) => ({
      id: group.id,
      title: group.title,
      anchor: group.anchor.slice(1),
      count: group.count,
      levels: levelViews(group.levels, journey, group.journey)
    }))
    const graphs = {
      main: sections.main.graph,
      groups: sections.groups.map((group) => ({
        id: group.id,
        anchor: group.anchor.slice(1),
        graph: group.graph
      }))
    }
    res.render('tools/journey', {
      exportSections: exportSections(journey),
      journey: {
        id: journey.id,
        name: journey.name,
        basePath: journey.basePath,
        start: journey.start,
        pageCount: journey.pages.length
      },
      homeUrl: homeUrl(journey),
      layoutLibraryPath: LAYOUT_LIBRARY_PATH,
      publicBaseUrl: publicBaseUrl(req),
      canExportScreens: canExportScreens(),
      canMarkHandoffs: canMarkHandoffs(),
      snapshotSource: journeySource(journey.id, snapshotsDir),
      notBuiltYet: journeyNotBuiltYet(journey.id, snapshotsDir),
      realChanges: journeyRealChanges(journey.id, snapshotsDir),
      notWorkedOutBehind: NOT_WORKED_OUT_BEHIND,
      handoffs: withHandoffState(journeyHandoffs(journey), journey.id),
      scenarios: scenarioViews(journey),
      levels,
      groups,
      edges: getEdges(journey),
      graphJson: JSON.stringify(graphs).replace(/</g, '\\u003c')
    })
  })

  router.get('/tools/journeys/:journey/flow.json', (req, res) => {
    const journey = loadJourneyForToolsPage(req, res, { contentDir })
    if (!journey) {
      return
    }
    res.json(toFlowJson(journey))
  })

  router.get('/tools/journeys/:journey/flow.mmd', (req, res) => {
    const journey = loadJourneyForToolsPage(req, res, { contentDir })
    if (!journey) {
      return
    }
    res.type('text/plain').send(toMermaid(journey))
  })

  router.get('/tools/journeys/:journey/screens.zip', async (req, res) => {
    const journey = loadJourneyForToolsPage(req, res, { contentDir })
    if (!journey) {
      return
    }
    const viewport = VIEWPORTS[req.query.viewport]
      ? req.query.viewport
      : 'desktop'
    const includeErrors = ticked(req.query.errors)
    const available = exportSections(journey).map((section) => section.id)
    const chosen = []
      .concat(req.query.section === undefined ? available : req.query.section)
      .filter((id) => available.includes(id))
    if (!chosen.length) {
      res
        .status(400)
        .type('text/plain')
        .send('Tick at least one section to export')
      return
    }
    const handoff = req.query.screens === 'handoff'
    const partial = chosen.length < available.length
    const folder = [
      journey.id,
      handoff ? 'handoff' : '',
      viewport === 'desktop' ? '' : viewport,
      partial ? chosen.join('+') : ''
    ]
      .filter(Boolean)
      .join('-')
    let screens
    try {
      screens = await captureScreens(journey, {
        baseUrl: `${req.protocol}://${req.get('host')}`,
        viewport,
        includeErrors,
        sections: chosen,
        handoff,
        stamp: ticked(req.query.stamp)
      })
    } catch (error) {
      res.status(500).type('text/plain').send(error.message)
      return
    }
    if (!screens.length) {
      res
        .status(404)
        .type('text/plain')
        .send('No page of this journey has a frozen copy to export yet')
      return
    }
    res.setHeader('Content-Type', 'application/zip')
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${folder}-screens.zip"`
    )
    const archive = new ZipArchive({ zlib: { level: 6 } })
    archive.on('error', (error) => {
      res.destroy(error)
    })
    archive.pipe(res)
    for (const { file, buffer } of screens) {
      archive.append(buffer, { name: `${folder}/${file}` })
    }
    archive.finalize()
  })

  router.get('/tools/journeys/:journey/compare/:page', (req, res) => {
    const journey = loadJourneyForToolsPage(req, res, { contentDir })
    if (!journey) {
      return
    }
    const page = journey.byId.get(req.params.page)
    if (!page) {
      res.status(404).type('text/plain').send('No such page to compare')
      return
    }
    const showsErrors = isQuestionType(page.type) || page.type === 'custom'
    const errorStates = showsErrors ? previewErrorStates(page) : []
    const fileOf = (contentFile) => contentFile.split('/').pop()
    res.render('tools/compare', {
      journey: {
        id: journey.id,
        name: journey.name,
        basePath: journey.basePath
      },
      page: {
        id: page.id,
        path: page.path,
        type: page.type,
        heading: page.content.heading,
        isCustom: page.type === 'custom',
        file: fileOf(page.contentFile),
        folder: page.contentFile.replace(/\/[^/]+$/, '')
      },
      copies: [
        {
          id: null,
          label: 'Default',
          file: fileOf(page.contentFile),
          query: ''
        },
        ...copyVariants(page).map((copy) => ({
          id: copy.id,
          label: copy.label,
          file: fileOf(copy.contentFile),
          query: `&${PREVIEW_COPY_PARAM}=${copy.id}`
        }))
      ],
      errorQuery: errorStates.length ? errorStates[0].query : null,
      samples: ((page.preview && page.preview.variants) || []).map((item) => ({
        id: item.id,
        label: item.label || item.id,
        selected: item.id === String(req.query[VARIANT_PARAM] || '')
      })),
      wallUrl: `/tools/journeys/${journey.id}#screen-${page.id}`,
      publicBaseUrl: publicBaseUrl(req)
    })
  })

  router.post(
    '/tools/journeys/:journey/pages/:page/handoff/:action',
    async (req, res) => {
      if (!canMarkHandoffs()) {
        res.status(404).type('text/plain').send('Not available here')
        return
      }
      let journey
      try {
        journey = loadJourney(req.params.journey)
      } catch (error) {
        res.status(404).type('text/plain').send(error.message)
        return
      }
      const page = journey.byId.get(req.params.page)
      if (!page) {
        res.status(404).type('text/plain').send('No such page')
        return
      }
      const lines = {
        mark: () => {
          const on = today()
          const again = committedHandoff(journey.id, page.id).on === on
          return { on, note: again ? againNote() : null }
        },
        remove: () => ({ on: null, note: null }),
        undo: () => committedHandoff(journey.id, page.id)
      }
      if (!lines[req.params.action]) {
        res.status(400).type('text/plain').send('Unknown action')
        return
      }
      const { on, note } = lines[req.params.action]()
      try {
        await setHandoff(journey.id, page.id, on, note)
      } catch (error) {
        res.status(500).type('text/plain').send(error.message)
        return
      }
      res.json({ page: page.id, handoff: on })
    }
  )

  router.get('/tools/journeys/:journey/screens/:page.jpg', async (req, res) => {
    const journey = loadJourneyForToolsPage(req, res, { contentDir })
    if (!journey) {
      return
    }
    let screen
    try {
      screen = await captureScreen(journey, {
        baseUrl: `${req.protocol}://${req.get('host')}`,
        viewport: 'desktop',
        pageId: req.params.page,
        error: req.query.error ? String(req.query.error) : null,
        variant: req.query[VARIANT_PARAM]
          ? String(req.query[VARIANT_PARAM])
          : null,
        copy: req.query[COPY_PARAM] ? String(req.query[COPY_PARAM]) : null,
        handoff: req.query.handoff === '1',
        stamp: ticked(req.query.stamp)
      })
    } catch (error) {
      res.status(500).type('text/plain').send(error.message)
      return
    }
    if (!screen) {
      res.status(404).type('text/plain').send('No such screen to export')
      return
    }
    res.setHeader('Content-Type', 'image/jpeg')
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${journey.id}-${screen.file}"`
    )
    res.send(screen.buffer)
  })

  return router
}

module.exports = createToolsRouter()
module.exports.createToolsRouter = createToolsRouter
