const { execFileSync } = require('child_process')
const fs = require('fs')
const path = require('path')

const READER = path.join(__dirname, 'read-navigation.mjs')

const readNavigation = ({ nodeBin, flowFile, outFile }) => {
  try {
    execFileSync(nodeBin, [READER, flowFile, outFile], { stdio: 'pipe' })
  } catch (error) {
    throw new Error(
      `Could not read the navigation from ${flowFile}: ${error.stderr}`,
      { cause: error }
    )
  }
  return JSON.parse(fs.readFileSync(outFile, 'utf8'))
}

const flowNodeOf = (row) => ({
  id: row.id,
  heading: row.slug,
  path: `#screen-${row.id}`,
  kind: row.order === 1 ? 'start' : 'main',
  anchor: false,
  onMainChain: true
})

const flowEdgeOf = (from, to, index) => ({
  id: `e${index}`,
  fromId: from.id,
  toId: to.id,
  label: '',
  kind: 'next',
  dashed: false,
  external: false,
  onMainChain: true
})

const buildFlowGraph = (rows) => ({
  mainChain: rows.map((row) => row.id),
  nodes: rows.map(flowNodeOf),
  edges: rows.slice(1).map((row, index) => flowEdgeOf(rows[index], row, index))
})

const takeRequestFor = ({ overlayId, pin }, row) =>
  `Run tim prototype take ${overlayId} ${row.id} to take the ${row.id} page (slug ${row.slug}) of the ${overlayId} overlay, pinned at ${pin}.`

module.exports = { readNavigation, buildFlowGraph, takeRequestFor }
