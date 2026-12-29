const { isDeepStrictEqual } = require('util')
const { loadYaml } = require('./yaml')

const WORKING_TREE = 'working tree'
const UNPARSABLE = Symbol('unparsable journey.yaml')

const stampYamlKey = (commit, journeyId) => `${commit}:${journeyId}`

const copyFamilyOf = (pageFile) => {
  const stem = pageFile.replace(/\.md$/, '')
  return (file) => file === pageFile || file.startsWith(`${stem}~`)
}

const ruleEntryOf = ({ yamlText, journeyId, pageId, commit }) => {
  try {
    const entry = (loadYaml(yamlText)?.pages ?? []).find(
      (page) => page?.id === pageId
    )
    if (!entry) {
      return null
    }
    const { handoff: _handoff, ...rules } = entry
    return rules
  } catch (error) {
    console.warn(
      `Cannot read the journey.yaml of ${journeyId} for page ${pageId} at ${commit}, so the page counts as changed since handoff`,
      { err: error }
    )
    return UNPARSABLE
  }
}

const contentNow = (gitState, file) => {
  if (!gitState.uncommitted.has(file)) {
    return gitState.blobs.get(`HEAD:${file}`)
  }
  return gitState.workingBlobs.get(file)
}

const copyChanged = ({ gitState, stampCommit, pageFile }) =>
  gitState.files
    .filter(copyFamilyOf(pageFile))
    .some(
      (file) =>
        gitState.blobs.get(`${stampCommit}:${file}`) !==
        contentNow(gitState, file)
    )

const rulesChanged = ({
  gitState,
  stampCommit,
  journeyId,
  pageId,
  yamlText
}) => {
  const then = ruleEntryOf({
    yamlText:
      gitState.stampYaml.get(stampYamlKey(stampCommit, journeyId)) ?? '',
    journeyId,
    pageId,
    commit: stampCommit
  })
  const now = ruleEntryOf({
    yamlText,
    journeyId,
    pageId,
    commit: WORKING_TREE
  })
  if (then === UNPARSABLE || now === UNPARSABLE) {
    return true
  }
  return !isDeepStrictEqual(then, now)
}

const pageChangedSinceHandoff = (inputs) =>
  copyChanged(inputs) || rulesChanged(inputs)

module.exports = { pageChangedSinceHandoff, stampYamlKey }
