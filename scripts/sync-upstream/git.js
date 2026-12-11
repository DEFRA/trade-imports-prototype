const { execFileSync, spawnSync } = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')

function git(cwd, args) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe']
  }).trim()
}

function readAt(cwd, commit, file) {
  const result = spawnSync('git', ['show', `${commit}:${file}`], {
    cwd,
    maxBuffer: 256 * 1024 * 1024
  })
  return result.status === 0 ? result.stdout : null
}

function headCommit(cwd, branch) {
  return git(cwd, ['rev-parse', `${branch}^{commit}`])
}

function changedBetween(cwd, from, to) {
  const out = git(cwd, ['diff', '--name-status', '--no-renames', from, to])
  return out
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [status, file] = line.split('\t')
      return { status, file }
    })
}

/**
 * Merge `theirs` into `ours` from their common `base`. Returns the merged
 * content and how many conflicts it holds.
 */
function mergeContents({ ours, base, theirs }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'merge-'))
  try {
    const files = { ours, base, theirs }
    for (const [name, content] of Object.entries(files)) {
      fs.writeFileSync(path.join(dir, name), content)
    }
    const result = spawnSync(
      'git',
      [
        'merge-file',
        '--stdout',
        '-L',
        'ours',
        '-L',
        'recorded upstream commit',
        '-L',
        'upstream',
        path.join(dir, 'ours'),
        path.join(dir, 'base'),
        path.join(dir, 'theirs')
      ],
      { maxBuffer: 256 * 1024 * 1024 }
    )
    if (result.status === null || result.status < 0 || result.status > 127) {
      throw new Error(`git merge-file failed: ${result.stderr}`)
    }
    return { merged: result.stdout, conflicts: result.status }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

function cloneUpstream(repository, branch) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'upstream-'))
  git(dir, ['clone', '--quiet', '--branch', branch, repository, dir])
  return dir
}

module.exports = {
  git,
  readAt,
  headCommit,
  changedBetween,
  mergeContents,
  cloneUpstream
}
