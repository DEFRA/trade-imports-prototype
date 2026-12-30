const { execFileSync } = require('child_process')
const fs = require('fs')
const path = require('path')
const { makeTempDir } = require('./content-folder')

function git(repoDir, args, env = {}) {
  return execFileSync('git', args, {
    cwd: repoDir,
    encoding: 'utf8',
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'Test',
      GIT_AUTHOR_EMAIL: 'test@example.com',
      GIT_COMMITTER_NAME: 'Test',
      GIT_COMMITTER_EMAIL: 'test@example.com',
      ...env
    }
  }).trim()
}

function initRepo() {
  const repoDir = makeTempDir('repo')
  git(repoDir, ['init', '--quiet', '--initial-branch=main'])
  git(repoDir, ['config', 'commit.gpgsign', 'false'])
  git(repoDir, ['config', 'tag.gpgsign', 'false'])
  git(repoDir, ['config', 'gc.auto', '0'])
  git(repoDir, ['config', 'maintenance.auto', 'false'])
  return repoDir
}

/**
 * Write `files` ({ path: text }) and commit them, dated `committedAt` (an
 * ISO date-time) when given. Returns the commit sha.
 */
function commitFiles(repoDir, files, message = 'commit', { committedAt } = {}) {
  for (const [file, text] of Object.entries(files)) {
    const target = path.join(repoDir, file)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, text)
  }
  git(repoDir, ['add', '--all'])
  git(
    repoDir,
    ['commit', '--quiet', '--message', message],
    committedAt ? { GIT_COMMITTER_DATE: committedAt } : {}
  )
  return git(repoDir, ['rev-parse', 'HEAD'])
}

function shallowClone(repoDir) {
  const cloneDir = makeTempDir('shallow')
  git(cloneDir, ['clone', '--quiet', '--depth', '1', `file://${repoDir}`, '.'])
  return cloneDir
}

function tagCommit(repoDir, tag, commit = 'HEAD') {
  git(repoDir, ['tag', tag, commit])
}

function listTags(repoDir, pattern = '*') {
  const out = git(repoDir, ['tag', '--list', pattern])
  return out ? out.split('\n').sort() : []
}

const STAND_IN_FRONTEND_FILES = {
  '.nvmrc': `${process.version}\n`,
  'package.json': JSON.stringify({
    name: 'stand-in-frontend',
    version: '1.0.0',
    type: 'module',
    main: 'index.js',
    scripts: { 'build:frontend': 'true' }
  }),
  'package-lock.json': JSON.stringify({
    name: 'stand-in-frontend',
    version: '1.0.0',
    lockfileVersion: 3,
    requires: true,
    packages: { '': { name: 'stand-in-frontend', version: '1.0.0' } }
  }),
  'flow/flow.js': `export const sections = [{ id: 'only', pages: [{ id: 'first', slug: 'first' }] }]\n`,
  'index.js': `import { createServer } from 'node:http'
createServer((req, res) => res.end('stand-in frontend')).listen(
  Number(process.env.PORT),
  process.env.HOST
)
`
}

/**
 * Initialises a repo holding `files`, which default to the stand-in frontend
 * files. Returns the repo directory and its head commit.
 */
function initStandInFrontend({ files = STAND_IN_FRONTEND_FILES } = {}) {
  const repoDir = initRepo()
  git(repoDir, ['config', 'uploadpack.allowAnySHA1InWant', 'true'])
  const head = commitFiles(repoDir, files, 'stand-in frontend')
  return { repoDir, head }
}

module.exports = {
  git,
  initRepo,
  commitFiles,
  shallowClone,
  tagCommit,
  listTags,
  initStandInFrontend
}
