import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
const { trackTempDirs } = require('../../test-support/content-folder')
const { commitFiles, git, initRepo } = require('../../test-support/git-repo')
const { pushSync } = require('./push')

const { tempDir, track, removeAll } = trackTempDirs()

const NEW_BRANCH = 'chore/NO_JIRA-sync-real-data-2026-12-14-0900'
const NOW = new Date('2026-12-14T09:00:00Z')
const PASSING = [{ name: 'stand-in check', command: 'true', args: [] }]
const FAILING = [
  {
    name: 'stand-in check',
    command: 'ls',
    args: ['no-such-file-for-the-check']
  }
]

let repoRoot
let remote
let ghLog
let ghEnv
let printed

const standInGh = () => {
  const binDir = tempDir('bin')
  ghLog = path.join(tempDir('gh'), 'calls.log')
  const listFile = path.join(tempDir('gh-list'), 'list.json')
  fs.writeFileSync(
    listFile,
    JSON.stringify([
      {
        number: 4,
        url: 'https://example.test/pull/4',
        headRefName: 'chore/NO_JIRA-sync-real-data-2026-12-07-0900'
      },
      {
        number: 9,
        url: 'https://example.test/pull/9',
        headRefName: NEW_BRANCH
      },
      {
        number: 5,
        url: 'https://example.test/pull/5',
        headRefName: 'feat/something-else'
      }
    ])
  )
  fs.writeFileSync(
    path.join(binDir, 'gh'),
    `#!/bin/sh
echo "$@" >> "$GH_LOG"
case "$1 $2" in
  "pr create") echo "https://example.test/pull/9" ;;
  "pr list") cat "$GH_LIST" ;;
esac
`,
    { mode: 0o755 }
  )
  ghEnv = {
    PATH: `${binDir}${path.delimiter}${process.env.PATH}`,
    GH_LOG: ghLog,
    GH_LIST: listFile
  }
}

const ghCalls = () =>
  fs.existsSync(ghLog) ? fs.readFileSync(ghLog, 'utf8').trim().split('\n') : []

const branchesOnRemote = () =>
  git(remote, ['branch', '--list'])
    .split('\n')
    .map((line) => line.replace(/^[* ]+/, ''))

const sync = (checks) =>
  pushSync({
    repoRoot,
    commitsRead: ['animals abc123'],
    checks,
    now: NOW,
    env: ghEnv,
    print: (line) => printed.push(line)
  })

beforeEach(() => {
  remote = tempDir('remote')
  git(remote, ['init', '--quiet', '--bare', '--initial-branch=main'])
  repoRoot = initRepo()
  track(repoRoot)
  git(repoRoot, ['config', 'user.name', 'Test'])
  git(repoRoot, ['config', 'user.email', 'test@example.com'])
  commitFiles(repoRoot, { 'app/data/animals/countries.json': '[]\n' }, 'first')
  git(repoRoot, ['remote', 'add', 'origin', remote])
  git(repoRoot, ['push', '--quiet', 'origin', 'main'])
  standInGh()
  printed = []
})

afterEach(removeAll)

describe('#pushSync', { timeout: 30000 }, () => {
  it('pushes nothing and opens no pull request when nothing under app/data changed', () => {
    const result = sync(PASSING)

    expect(result).toEqual({ opened: false, failed: false })
    expect(branchesOnRemote()).toEqual(['main'])
    expect(ghCalls()).toEqual([])
    expect(printed).toEqual([
      'Nothing under app/data changed, so no pull request was opened'
    ])
  })

  it('pushes a dated branch, opens a pull request and closes the earlier data pull requests with a comment naming the new one', () => {
    fs.writeFileSync(
      path.join(repoRoot, 'app/data/animals/countries.json'),
      '[{"code":"FR"}]\n'
    )

    const result = sync(PASSING)

    const calls = ghCalls()
    expect(result).toEqual({ opened: true, failed: false })
    expect(branchesOnRemote()).toContain(NEW_BRANCH)
    expect(calls.filter((call) => call.startsWith('pr create'))).toHaveLength(1)
    expect(calls.filter((call) => call.startsWith('pr close'))).toEqual([
      'pr close 4 --comment Replaced by https://example.test/pull/9'
    ])
    expect(printed).toContain(
      'Closed https://example.test/pull/4, replaced by https://example.test/pull/9'
    )
  })

  it('opens nothing and fails, naming the check, when a check is red', () => {
    fs.writeFileSync(
      path.join(repoRoot, 'app/data/animals/countries.json'),
      '[{"code":"FR"}]\n'
    )

    const result = sync(FAILING)

    expect(result).toEqual({ opened: false, failed: true })
    expect(branchesOnRemote()).toEqual(['main'])
    expect(ghCalls()).toEqual([])
    expect(printed).toHaveLength(2)
    expect(printed[0]).toBe(
      'The stand-in check failed on the synced data, so no pull request was opened'
    )
    expect(printed[1]).toContain('no-such-file-for-the-check')
  })
})
