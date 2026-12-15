const { execFileSync } = require('child_process')
const fs = require('fs')
const path = require('path')
const { test, expect } = require('@playwright/test')
const { manifestPinOf, saveParticipantState } = require('../base/support')
const { handoffTraceFolderOf } = require('../../scripts/walkthrough/trace-sets')

const JOURNEY = 'apply-juggling-licence'
const HANDOFF_DATE = '2026-10-23'
const TAG = `handoff/${JOURNEY}/${HANDOFF_DATE}`
const SET = 'high-risk-plants'
const APP = 'plants-frontend'
const WORKAREA = 'handoff-proof'
const PLANTS_FRONTEND = 'trade-imports-plants-frontend'
const PROTOTYPE_ROOT = path.join(__dirname, '..', '..')
const WORKSPACE_ROOT = path.join(PROTOTYPE_ROOT, '..', '..')
const WORKAREA_DIR = path.join(WORKSPACE_ROOT, 'workareas', WORKAREA)
const PROTOTYPE_COPY_DIR = path.join(WORKAREA_DIR, 'prototype-copy')

const timResult = (args, traceArgs = []) => {
  const stdout = execFileSync(
    'tim',
    [
      ...args,
      '--json',
      '--workspace',
      WORKSPACE_ROOT,
      ...(traceArgs.length ? ['--', ...traceArgs] : [])
    ],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
  )
  return JSON.parse(stdout).result
}

const writeJson = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`)
}

const startingSources = {
  goal: 'Prove a handoff assembles into sources the pipeline accepts.',
  repos: { 'plants-frontend': PLANTS_FRONTEND },
  reposWhy: 'The real frontend the handoff is compared with.',
  precedence: ['repo:plants-frontend'],
  sources: [
    {
      id: 'repo:plants-frontend',
      kind: 'repo',
      locator: `repos/${PLANTS_FRONTEND}`,
      scope: 'the journey flow',
      role: 'what exists today'
    }
  ]
}

const captureConfig = () => ({
  apps: {
    [APP]: {
      repo: `repos/${PLANTS_FRONTEND}`,
      fitScript: 'test:fit',
      projects: ['journeys'],
      flow: 'src/server/app/sets/high-risk-plants/journeys/linear/flow/flow.js',
      pagePath: '/high-risk-plants/notifications/{journeyId}/{slug}'
    }
  }
})

const traceSourcesOf = () =>
  JSON.parse(
    fs.readFileSync(path.join(WORKAREA_DIR, 'sources.json'), 'utf8')
  ).sources.filter(({ kind }) => kind === 'trace')

const zipsIn = (folder) =>
  fs.readdirSync(folder).filter((name) => name.endsWith('.zip'))

const copyWalkthroughSetToPrototypeCopy = () => {
  const traceFolder = handoffTraceFolderOf(JOURNEY, HANDOFF_DATE)
  fs.cpSync(
    path.join(PROTOTYPE_ROOT, '.walkthroughs', 'traces', traceFolder),
    path.join(PROTOTYPE_COPY_DIR, '.walkthroughs', 'traces', traceFolder),
    { recursive: true }
  )
}

test.describe('a handoff captured through the prototype proxy', () => {
  test('walks, captures through the proxy, assembles and opens a trace from each set', async ({
    page
  }) => {
    expect(
      fs.existsSync(path.join(WORKSPACE_ROOT, 'repos.json')),
      `${WORKSPACE_ROOT} holds no repos.json`
    ).toBe(true)
    const pin = manifestPinOf(SET)
    const expectedWorkers = timResult(['build', 'workers']).workers[
      `${PLANTS_FRONTEND}/fit`
    ]

    fs.rmSync(WORKAREA_DIR, { recursive: true, force: true })
    writeJson(path.join(WORKAREA_DIR, 'sources.json'), startingSources)
    writeJson(path.join(WORKAREA_DIR, 'capture.json'), captureConfig())

    execFileSync(
      'npm',
      ['run', 'walkthrough', '--', '--handoff', TAG, '--set', SET],
      { cwd: PROTOTYPE_ROOT, stdio: 'inherit' }
    )
    copyWalkthroughSetToPrototypeCopy()

    const storageState = await saveParticipantState(page, 'handoff-proof', {
      folder: WORKAREA_DIR
    })
    const origin = new URL(page.url()).origin

    const capture = timResult([
      'capture',
      WORKAREA,
      '--app',
      APP,
      '--commit',
      pin,
      '--base-url',
      origin,
      '--no-web-server',
      '--storage-state',
      storageState
    ])
    const manifest = JSON.parse(
      fs.readFileSync(path.join(capture.captureDir, 'manifest.json'), 'utf8')
    )
    expect({
      sha: manifest.sha,
      webServer: manifest.webServer,
      baseUrl: manifest.baseUrl,
      storageStateUsed: manifest.storageStateUsed,
      workers: manifest.command.includes(`--workers=${expectedWorkers}`)
    }).toEqual({
      sha: pin,
      webServer: false,
      baseUrl: origin,
      storageStateUsed: true,
      workers: true
    })

    timResult([
      'prototype',
      'handoff',
      WORKAREA,
      '--tag',
      TAG,
      '--app',
      APP,
      '--commit',
      pin,
      '--prototype-folder',
      PROTOTYPE_COPY_DIR
    ])
    const check = timResult(['distil', 'check', WORKAREA, '--stage', 'sources'])
    expect(check.sources.map(({ id }) => id)).toEqual(
      expect.arrayContaining(traceSourcesOf().map(({ id }) => id))
    )

    const walkthroughSources = traceSourcesOf().filter(({ scope }) =>
      scope.includes(TAG)
    )
    const captureSources = traceSourcesOf().filter(({ scope }) =>
      scope.includes(pin)
    )
    expect([walkthroughSources.length, captureSources.length]).toEqual([1, 1])
    for (const source of [...walkthroughSources, ...captureSources]) {
      const folder = path.join(WORKSPACE_ROOT, source.locator)
      const [zip] = zipsIn(folder)
      expect(zip, `${folder} holds a .zip`).toBeDefined()
      const traceArgs = ['distil', 'trace', WORKAREA, '--source', source.id]
      timResult(traceArgs, ['open', path.join(folder, zip)])
      expect(timResult(traceArgs, ['actions']).lines).toBeGreaterThan(0)
    }
  })
})
