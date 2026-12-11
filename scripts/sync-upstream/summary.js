function section(title, items) {
  return items.length
    ? [`${title} (${items.length}):`, ...items.map((item) => `  ${item}`)]
    : []
}

function formatSummary(result, { dryRun }) {
  if (result.from === result.to) {
    return `Upstream has nothing new since ${result.from}`
  }
  const lines = [
    `${dryRun ? 'Would take' : 'Took'} upstream ${result.from.slice(0, 9)}..${result.to.slice(0, 9)}`,
    ...section('Added', result.added),
    ...section('Updated', result.updated),
    ...section('Removed', result.removed),
    ...section(
      'Changed upstream but excluded, so not taken',
      result.excludedChanged
    ),
    ...section(
      'Conflicts, resolve the markers by hand',
      result.conflicts.map((conflict) => `${conflict.file}: ${conflict.reason}`)
    )
  ]
  return lines.join('\n')
}

module.exports = { formatSummary }
