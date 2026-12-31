// From DEFRA/content-driven-prototype (MIT/OGL, see LICENSES/)

const {
  loadJourney,
  getJourneyIds,
  getRouteConstants,
  isQuestionType,
  validateChoiceValues,
  answerLabels,
  TYPES
} = require('./loader')
const { createJourneyRouter, dispatch, previewData } = require('./router')
const { watchContent } = require('./watch')
const {
  getEdges,
  journeyGroups,
  journeySections,
  exportSections,
  layoutLevels,
  sampleVia,
  mainChain,
  isExitPage,
  exportScreens,
  previewVariants,
  copyVariants,
  journeyScenarios,
  previewErrorKey,
  previewErrorStates,
  toMermaid,
  toFlowJson,
  toFlowGraph
} = require('./flow')
const {
  captureScreens,
  captureScreen,
  canExportScreens,
  VIEWPORTS
} = require('./screenshots')
const { createRenderer, interpolate } = require('./markdown')
const {
  pageHandoff,
  journeyHandoffs,
  isHandoffDate,
  LATEST
} = require('./history')
const {
  canMarkHandoffs,
  handoffMark,
  setHandoff,
  committedHandoff,
  today,
  againNote
} = require('./handoff-marks')
const {
  loadFrozenJourney,
  resolveHandoffCommit,
  extractFrozenCopy,
  frozenCopyDir,
  MOUNT: HANDOFFS_MOUNT
} = require('./frozen-copies')
const { pageSnapshotMarks } = require('./snapshot-record')
const { evaluate, firstMatch, describeCondition } = require('./expressions')

module.exports = {
  loadJourney,
  getJourneyIds,
  getRouteConstants,
  isQuestionType,
  validateChoiceValues,
  answerLabels,
  TYPES,
  createJourneyRouter,
  dispatch,
  previewData,
  watchContent,
  getEdges,
  journeyGroups,
  journeySections,
  exportSections,
  layoutLevels,
  sampleVia,
  mainChain,
  isExitPage,
  exportScreens,
  previewVariants,
  copyVariants,
  journeyScenarios,
  previewErrorKey,
  previewErrorStates,
  captureScreens,
  captureScreen,
  canExportScreens,
  VIEWPORTS,
  toMermaid,
  toFlowJson,
  toFlowGraph,
  createRenderer,
  interpolate,
  pageHandoff,
  journeyHandoffs,
  canMarkHandoffs,
  handoffMark,
  setHandoff,
  committedHandoff,
  today,
  againNote,
  isHandoffDate,
  LATEST,
  loadFrozenJourney,
  resolveHandoffCommit,
  extractFrozenCopy,
  frozenCopyDir,
  HANDOFFS_MOUNT,
  pageSnapshotMarks,
  evaluate,
  firstMatch,
  describeCondition
}
