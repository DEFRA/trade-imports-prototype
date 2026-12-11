const { execFileSync } = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')

const git = (args, options = {}) =>
  execFileSync('git', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    ...options
  }).trim()

const headOf = (cloneUrl, branch) => {
  const output = git(['ls-remote', cloneUrl, `refs/heads/${branch}`])
  const [sha] = output.split(/\s+/)
  if (!sha) {
    throw new Error(`${cloneUrl} has no branch ${branch}`)
  }
  return sha
}

const mainHasFile = (cloneUrl, file) => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'remote-main-'))
  try {
    git(['init', '--quiet', '--bare'], { cwd: scratch })
    git(['fetch', '--quiet', '--depth', '1', cloneUrl, 'refs/heads/main'], {
      cwd: scratch
    })
    try {
      git(['cat-file', '-e', `FETCH_HEAD:${file}`], { cwd: scratch })
      return true
    } catch {
      return false
    }
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true })
  }
}

module.exports = { git, headOf, mainHasFile }
