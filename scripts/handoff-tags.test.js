import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  commitFiles,
  initRepo,
  listTags,
  tagCommit
} from '../test-support/git-repo'
import { removeTempDir } from '../test-support/content-folder'

const PROJECT_ROOT = path.join(__dirname, '..')
const ALL_ZERO_COMMIT = '0'.repeat(40)

function journeyYaml(handoffs) {
  const pages = Object.entries(handoffs)
    .map(([id, date]) => `  - id: ${id}\n    handoff: ${date}\n`)
    .join('')
  return `id: renew\npages:\n${pages}`
}

describe('handoff tags', () => {
  let repoDir

  function projectFile(file) {
    return fs.readFileSync(path.join(PROJECT_ROOT, file), 'utf8')
  }

  function runWholeTreeTagging() {
    return execFileSync('node', ['scripts/handoff-tags.js'], {
      cwd: repoDir,
      encoding: 'utf8',
      env: { ...process.env, BEFORE_SHA: ALL_ZERO_COMMIT }
    })
  }

  beforeEach(() => {
    repoDir = initRepo()
    commitFiles(
      repoDir,
      {
        'content/renew/journey.yaml': journeyYaml({ start: '2026-01-01' }),
        'scripts/handoff-tags.js': projectFile('scripts/handoff-tags.js'),
        'app/lib/journey-engine/history.js': projectFile(
          'app/lib/journey-engine/history.js'
        ),
        'app/lib/journey-engine/handoff-changes.js': projectFile(
          'app/lib/journey-engine/handoff-changes.js'
        ),
        'app/lib/journey-engine/yaml.js': projectFile(
          'app/lib/journey-engine/yaml.js'
        )
      },
      'first handoff'
    )
    tagCommit(repoDir, 'handoff/renew/2026-01-01')
    commitFiles(
      repoDir,
      {
        'content/renew/journey.yaml': journeyYaml({
          start: '2026-01-01',
          choice: '2026-02-02'
        })
      },
      'second handoff'
    )
    fs.symlinkSync(
      path.join(PROJECT_ROOT, 'node_modules'),
      path.join(repoDir, 'node_modules')
    )
  })

  afterEach(() => {
    removeTempDir(repoDir)
  })

  it('tags only the handoff date that has no tag yet', () => {
    const output = runWholeTreeTagging()

    expect(listTags(repoDir, 'handoff/*')).toEqual([
      'handoff/renew/2026-01-01',
      'handoff/renew/2026-02-02'
    ])
    expect(output).toContain('tagged handoff/renew/2026-02-02')
  })

  it('reports the handoff date that already has a tag as existing', () => {
    const output = runWholeTreeTagging()

    expect(output).toContain('handoff/renew/2026-01-01 already exists')
  })
})
