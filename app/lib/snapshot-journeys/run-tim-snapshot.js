const { execFile } = require('child_process')
const path = require('path')

const REPO_ROOT = path.join(__dirname, '../../..')
const MAX_OUTPUT_BYTES = 8 * 1024 * 1024
const TIM_MISSING_MESSAGE =
  'tim is not on your PATH. Run npm --prefix tim link in the workspace, then try again.'

function timArguments({ journey, commit }) {
  return [
    'prototype',
    'snapshot',
    journey,
    ...(commit ? ['--at', commit] : []),
    '--json'
  ]
}

function describeRequest({ journey, commit }) {
  return `${journey} at ${commit || 'the branch tip'}`
}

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

function outcomeOf({ error, stdout, request }) {
  if (error?.code === 'ENOENT') {
    console.warn(
      `Could not take a snapshot of ${describeRequest(request)}: tim was not found`,
      error
    )
    return { ok: false, message: TIM_MISSING_MESSAGE }
  }
  const envelope = envelopeOf(stdout)
  if (!isAnswer(envelope)) {
    console.warn(
      `Could not take a snapshot of ${describeRequest(request)}: tim answered with no usable JSON: ${stdout}`,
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
  console.warn(
    `tim refused a snapshot of ${describeRequest(request)}: ${message}`
  )
  return { ok: false, message }
}

/**
 * Runs `tim prototype snapshot` for a real journey from this repo's folder,
 * so tim finds the workspace by walking up. Answers `{ ok: true, result }`
 * with tim's result, or `{ ok: false, message }` with what tim said.
 */
function runTimSnapshot(request) {
  return new Promise((resolve) => {
    execFile(
      'tim',
      timArguments(request),
      { cwd: REPO_ROOT, maxBuffer: MAX_OUTPUT_BYTES },
      (error, stdout) => resolve(outcomeOf({ error, stdout, request }))
    )
  })
}

module.exports = { runTimSnapshot, TIM_MISSING_MESSAGE }
