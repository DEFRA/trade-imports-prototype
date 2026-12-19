const { execFile } = require('child_process')
const path = require('path')

const TIM_MISSING_MESSAGE =
  'tim is not on your PATH. Run npm --prefix tim link in the workspace, then try again.'

function envelopeOf(stdout) {
  try {
    return JSON.parse(stdout)
  } catch {
    return null
  }
}

function refusalMessageOf(envelope) {
  const message = envelope?.errors?.[0]?.message
  return typeof message === 'string' ? message : null
}

function isAnswer(envelope) {
  return envelope?.ok === true || refusalMessageOf(envelope) !== null
}

function outcomeOf({ error, stdout, description }) {
  if (error?.code === 'ENOENT') {
    console.warn(`Could not ${description}: tim was not found`, error)
    return { ok: false, message: TIM_MISSING_MESSAGE }
  }
  const envelope = envelopeOf(stdout)
  if (!isAnswer(envelope)) {
    console.warn(
      `Could not ${description}: tim answered with no usable JSON: ${stdout}`,
      error
    )
    return {
      ok: false,
      message: `tim did not answer. ${error?.message ?? ''}`.trim()
    }
  }
  if (envelope.ok === true) {
    return { ok: true, result: envelope.result }
  }
  const message = refusalMessageOf(envelope)
  console.warn(`tim refused to ${description}: ${message}`)
  return { ok: false, message }
}

/**
 * Runs one `tim prototype` subcommand with `--json` from this repo's folder,
 * so tim finds the workspace by walking up. Answers `{ ok: true, result }`
 * with tim's result, or `{ ok: false, message }` with what tim said.
 *
 * @param {object} request
 * @param {string[]} request.args - The subcommand and its arguments, such as `['copy', 'plants', 'plants-trial']`
 * @param {string} request.description - What the request does, for the log, such as `copy plants to plants-trial`
 */
function runTimPrototype({ args, description }) {
  const repoRoot = path.join(__dirname, '../../..')
  const maxOutputBytes = 8 * 1024 * 1024
  return new Promise((resolve) => {
    execFile(
      'tim',
      ['prototype', ...args, '--json'],
      { cwd: repoRoot, maxBuffer: maxOutputBytes },
      (error, stdout) => resolve(outcomeOf({ error, stdout, description }))
    )
  })
}

module.exports = { runTimPrototype, TIM_MISSING_MESSAGE }
