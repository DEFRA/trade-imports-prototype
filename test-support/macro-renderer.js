const { load } = require('cheerio')
const { trackTempDirs } = require('./content-folder')
const { viewEngine } = require('./view-engine')

/**
 * Returns `renderMacro(file, macro, context)`, which renders the macro of a
 * view file called with the context's values in order, and gives the page as a
 * Cheerio document, and `removeAll`, which removes the temporary folders the
 * renders made.
 */
function macroRenderer() {
  const { tempDir, removeAll } = trackTempDirs()

  const renderMacro = (file, macro, context) => {
    const argumentNames = Object.keys(context).join(', ')
    return load(
      viewEngine({ layoutDir: tempDir('layout') }).renderString(
        `{% from "${file}" import ${macro} %}{{ ${macro}(${argumentNames}) }}`,
        context
      )
    )
  }

  return { renderMacro, removeAll }
}

module.exports = { macroRenderer }
