#!/usr/bin/env node
/**
 * Decides which check a pull request runs and whose fault a failure is.
 *
 *   node scripts/ci-check.js classify <file of changed paths> [<base commit>]
 *     prints `change=content` or `change=full`, and on stderr why each
 *     journey.yaml counts as one or the other
 *   node scripts/ci-check.js summary <change> <outcomes> <file of changed paths>
 *     prints the step summary; <outcomes> is `step=outcome,step=outcome`
 *
 * A pull request that changes only content runs the smaller check. Content is
 * markdown under content/, and a journey.yaml whose changes against the base
 * commit all sit under a `text:` key or block, or in a `handoff:` date, and
 * neither remove a key nor touch a `value:`. Every other change runs the full
 * suite.
 */

const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')
const { isDeepStrictEqual } = require('util')
const { loadYaml } = require('../app/lib/journey-engine/yaml')

const CONTENT_FAULT_STEPS = ['content-format', 'loader']
const SHARED_CONTENT_FOLDER = 'content/shared/'

function isContentMarkdown(file) {
  return file.startsWith('content/') && file.endsWith('.md')
}

function isJourneyFile(file) {
  return /^content\/[^/]+\/journey\.yaml$/.test(file)
}

function isPlainObject(value) {
  return Object.prototype.toString.call(value) === '[object Object]'
}

function changedKeyPaths(before, after, keyPath = []) {
  if (isPlainObject(before) && isPlainObject(after)) {
    const keys = new Set([...Object.keys(before), ...Object.keys(after)])
    return [...keys].flatMap((key) =>
      changedKeyPaths(before[key], after[key], [...keyPath, key])
    )
  }
  if (Array.isArray(before) && Array.isArray(after)) {
    const length = Math.max(before.length, after.length)
    return Array.from({ length }, (_, index) =>
      changedKeyPaths(before[index], after[index], [...keyPath, index])
    ).flat()
  }
  return isDeepStrictEqual(before, after) ? [] : [keyPath]
}

function isCopyOrHandoffPath(keyPath) {
  return keyPath.includes('text') || keyPath.at(-1) === 'handoff'
}

function valueAt(root, keyPath) {
  return keyPath.reduce((node, key) => node?.[key], root)
}

function holdsValueKey(node) {
  if (Array.isArray(node)) {
    return node.some(holdsValueKey)
  }
  if (!isPlainObject(node)) {
    return false
  }
  return Object.entries(node).some(
    ([key, child]) => key === 'value' || holdsValueKey(child)
  )
}

function losesKeys(beforeNode, afterNode) {
  if (beforeNode === undefined || beforeNode === null) {
    return false
  }
  return (
    afterNode === undefined ||
    afterNode === null ||
    (isPlainObject(beforeNode) && !isPlainObject(afterNode)) ||
    (Array.isArray(beforeNode) && !Array.isArray(afterNode))
  )
}

function fullCheckReason(keyPath, before, after) {
  const where = keyPath.length ? keyPath.join('.') : 'the whole file'
  if (!isCopyOrHandoffPath(keyPath)) {
    return `${where} changed, outside text: and handoff:`
  }
  const afterNode = valueAt(after, keyPath)
  if (losesKeys(valueAt(before, keyPath), afterNode)) {
    return `${where} removed, a template may read it`
  }
  if (keyPath.at(-1) === 'value' || holdsValueKey(afterNode)) {
    return `${where} changed, a value: is data the engine matches, not copy`
  }
  return null
}

function parseJourney(text) {
  try {
    return { journey: loadYaml(text) }
  } catch (err) {
    return { parseError: err.message.split('\n')[0] }
  }
}

/**
 * Whether a journey.yaml change is content or needs the full check, and why.
 * A file added, deleted or failing to parse needs the full check, and so does
 * a change outside `text:` and `handoff:`, a removed `text:` key and a
 * changed `value:`.
 *
 * @param {string | undefined} before the file at the base commit
 * @param {string | undefined} after the file in the pull request
 * @returns {{ change: 'content' | 'full', reason: string }}
 */
function journeyChange(before, after) {
  if (before === undefined || after === undefined) {
    return { change: 'full', reason: 'the file is added or deleted' }
  }
  const parsedBefore = parseJourney(before)
  const parsedAfter = parseJourney(after)
  const parseError = parsedBefore.parseError || parsedAfter.parseError
  if (parseError) {
    return { change: 'full', reason: `it does not parse: ${parseError}` }
  }
  const reasons = changedKeyPaths(parsedBefore.journey, parsedAfter.journey)
    .map((keyPath) =>
      fullCheckReason(keyPath, parsedBefore.journey, parsedAfter.journey)
    )
    .filter(Boolean)
  if (reasons.length) {
    return { change: 'full', reason: reasons[0] }
  }
  return { change: 'content', reason: 'only text: and handoff: changed' }
}

function journeyFileChange(file, readJourneyVersions) {
  if (!readJourneyVersions) {
    return { change: 'full', reason: 'no base commit to compare it with' }
  }
  const { before, after } = readJourneyVersions(file)
  return journeyChange(before, after)
}

/**
 * Which check a change runs, with a reason for each journey.yaml in it.
 * Without `readJourneyVersions`, a journey.yaml always needs the full check.
 *
 * @param {string[]} changedPaths
 * @param {{ readJourneyVersions?: (file: string) => { before?: string, after?: string } }} [options]
 * @returns {{ change: 'content' | 'full', journeyReasons: string[] }}
 */
function classifyChange(changedPaths, { readJourneyVersions } = {}) {
  const journeyReasons = []
  const isContentChange = (file) => {
    if (isContentMarkdown(file)) {
      return true
    }
    if (!isJourneyFile(file)) {
      return false
    }
    const { change, reason } = journeyFileChange(file, readJourneyVersions)
    journeyReasons.push(`${file}: ${change}, ${reason}`)
    return change === 'content'
  }
  const contentFlags = changedPaths.map(isContentChange)
  const allContent = contentFlags.length > 0 && contentFlags.every(Boolean)
  return { change: allContent ? 'content' : 'full', journeyReasons }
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

function readFileAtCommit(commit, file) {
  const shown = spawnSync('git', ['show', `${commit}:${file}`], {
    encoding: 'utf8'
  })
  return shown.status === 0 ? shown.stdout : undefined
}

function readWorkingFile(file) {
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : undefined
}

function journeyVersionsAgainst(baseCommit) {
  return (file) => ({
    before: readFileAtCommit(baseCommit, file),
    after: readWorkingFile(file)
  })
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
    const [changedFile, baseCommit] = rest
    const readJourneyVersions = baseCommit
      ? journeyVersionsAgainst(baseCommit)
      : undefined
    const { change, journeyReasons } = classifyChange(readPaths(changedFile), {
      readJourneyVersions
    })
    journeyReasons.forEach((reason) => console.error(reason))
    console.log(`change=${change}`)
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
  journeyChange,
  sharedContentChanges,
  engineOwner,
  failedStep,
  faultFor,
  summarise
}
