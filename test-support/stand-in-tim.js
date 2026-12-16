const fs = require('fs')
const path = require('path')

function replacePath(dir) {
  const originalPath = process.env.PATH
  process.env.PATH = dir
  return () => {
    process.env.PATH = originalPath
  }
}

/**
 * Puts a `tim` script that runs `script` first on PATH, in a folder the given
 * `tempDir` function makes, and returns a function that puts PATH back.
 */
function standInTim({ tempDir, script }) {
  const dir = tempDir('bin')
  fs.writeFileSync(path.join(dir, 'tim'), `#!/bin/sh\n${script}\n`, {
    mode: 0o755
  })
  return replacePath(dir)
}

/**
 * Puts a folder with no `tim` in it as the whole of PATH, and returns a
 * function that puts PATH back.
 */
function noTimOnPath({ tempDir }) {
  return replacePath(tempDir('empty'))
}

module.exports = { standInTim, noTimOnPath }
