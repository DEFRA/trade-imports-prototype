const { execFileSync } = require('child_process')
const fs = require('fs')
const path = require('path')
const { makeTempDir } = require('./content-folder')

function git(repoDir, args) {
  return execFileSync('git', args, {
    cwd: repoDir,
    encoding: 'utf8',
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'Test',
      GIT_AUTHOR_EMAIL: 'test@example.com',
      GIT_COMMITTER_NAME: 'Test',
      GIT_COMMITTER_EMAIL: 'test@example.com'
    }
  }).trim()
}

function initRepo() {
  const repoDir = makeTempDir('repo')
  git(repoDir, ['init', '--quiet', '--initial-branch=main'])
  git(repoDir, ['config', 'commit.gpgsign', 'false'])
  git(repoDir, ['config', 'tag.gpgsign', 'false'])
  return repoDir
}

/**
 * Write `files` ({ path: text }) and commit them. Returns the commit sha.
 */
function commitFiles(repoDir, files, message = 'commit') {
  for (const [file, text] of Object.entries(files)) {
    const target = path.join(repoDir, file)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, text)
  }
  git(repoDir, ['add', '--all'])
  git(repoDir, ['commit', '--quiet', '--message', message])
  return git(repoDir, ['rev-parse', 'HEAD'])
}

function tagCommit(repoDir, tag, commit = 'HEAD') {
  git(repoDir, ['tag', tag, commit])
}

function listTags(repoDir, pattern = '*') {
  const out = git(repoDir, ['tag', '--list', pattern])
  return out ? out.split('\n').sort() : []
}

module.exports = { git, initRepo, commitFiles, tagCommit, listTags }
