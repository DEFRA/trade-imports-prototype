#!/usr/bin/env node
/**
 * Decides which check a pull request runs and whose fault a failure is.
 *
 *   node scripts/ci-check.js classify <file of changed paths>
 *     prints `change=content` or `change=full`
 *   node scripts/ci-check.js summary <change> <outcomes> <file of changed paths>
 *     prints the step summary; <outcomes> is `step=outcome,step=outcome`
 *
 * A pull request that changes content markdown alone (no journey.yaml, and
 * nothing outside content/) runs the smaller check. Every other change runs
 * the full suite.
 */

const fs = require('fs')
const path = require('path')

const CONTENT_FAULT_STEPS = ['content-format', 'loader']
const SHARED_CONTENT_FOLDER = 'content/shared/'

function isContentMarkdown(file) {
  return file.startsWith('content/') && file.endsWith('.md')
}

function classifyChange(changedPaths) {
  return changedPaths.length > 0 && changedPaths.every(isContentMarkdown)
    ? 'content'
    : 'full'
}

function sharedContentChanges(changedPaths) {
  return changedPaths.filter((file) => file.startsWith(SHARED_CONTENT_FOLDER))
}

function engineOwner(codeownersText) {
  const rule = codeownersText
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line && !line.startsWith('#'))
  return rule ? rule.split(/\s+/)[1] : null
}

function failedStep(outcomes) {
  const failed = Object.entries(outcomes).find(
    ([, outcome]) => outcome === 'failure'
  )
  return failed ? failed[0] : null
}

/**
 * Whose fault a failure is. A loader refusal or a formatting failure on a
 * content change is the content's, for the designer to fix. A spec failing on
 * a content change, and any failure on an engine change, is the engine's.
 */
function faultFor({ change, step }) {
  return change === 'content' && CONTENT_FAULT_STEPS.includes(step)
    ? 'content'
    : 'engine'
}

function failureMessage({ change, step, owner }) {
  const fault = faultFor({ change, step })
  if (fault === 'content') {
    return `The ${step} check failed: a content fault. Fix the page or journey.yaml it names with your agent. \`npm run format\` fixes formatting.`
  }
  return `The ${step} check failed: an engine fault, not the content. Ask the engine owner ${owner} to fix it.`
}

function summarise({ change, outcomes, changedPaths, codeownersText }) {
  const lines = [
    `## ${change === 'content' ? 'Content check' : 'Full check'}`,
    ''
  ]
  const step = failedStep(outcomes)
  if (step) {
    lines.push(
      failureMessage({ change, step, owner: engineOwner(codeownersText) }),
      ''
    )
  }
  const shared = sharedContentChanges(changedPaths)
  if (shared.length) {
    lines.push(
      'This change touches shared content, used by more than one journey:',
      ...shared.map((file) => `- ${file}`),
      ''
    )
  }
  return lines.join('\n')
}

function readPaths(file) {
  return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean)
}

function parseOutcomes(text) {
  return Object.fromEntries(
    text
      .split(',')
      .filter(Boolean)
      .map((pair) => pair.split('='))
  )
}

function main([command, ...rest]) {
  if (command === 'classify') {
    console.log(`change=${classifyChange(readPaths(rest[0]))}`)
    return
  }
  if (command === 'summary') {
    const [change, outcomes, changedFile] = rest
    const codeownersText = fs.readFileSync(
      path.join(__dirname, '../.github/CODEOWNERS'),
      'utf8'
    )
    console.log(
      summarise({
        change,
        outcomes: parseOutcomes(outcomes),
        changedPaths: readPaths(changedFile),
        codeownersText
      })
    )
    return
  }
  throw new Error('Usage: ci-check.js classify|summary ...')
}

if (require.main === module) {
  main(process.argv.slice(2))
}

module.exports = {
  classifyChange,
  sharedContentChanges,
  engineOwner,
  failedStep,
  faultFor,
  summarise
}
