window.appSearchResults = (() => {
  const MIN_SEARCH_LENGTH = 3

  const wordsOf = (text) =>
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(Boolean)

  const escapeHtml = (value) =>
    String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')

  const jsonIn = (root, selector, fallback) => {
    const element = root.querySelector(selector)
    return element ? JSON.parse(element.textContent) : fallback
  }

  function wordStartRangesIn(text, queryWords) {
    const words = [...text.matchAll(/[a-z0-9]+/gi)].map((match) => ({
      value: match[0],
      start: match.index,
      end: match.index + match[0].length
    }))
    const startsWith = (word, queryWord) =>
      word.value.toLowerCase().startsWith(queryWord)
    if (queryWords.length === 1) {
      return words
        .filter((word) => startsWith(word, queryWords[0]))
        .map((word) => [word.start, word.end])
    }
    const ranges = []
    for (let index = 0; index <= words.length - queryWords.length; index++) {
      const isMatch = queryWords.every((queryWord, offset) =>
        startsWith(words[index + offset], queryWord)
      )
      if (isMatch) {
        queryWords.forEach((_, offset) => {
          const word = words[index + offset]
          ranges.push([word.start, word.end])
        })
      }
    }
    return ranges
  }

  function firstOccurrenceRangeIn(text, query) {
    const start = text.toLowerCase().indexOf(query.trim().toLowerCase())
    return start === -1 ? [] : [[start, start + query.trim().length]]
  }

  function highlightMatch(text, query) {
    const queryWords = wordsOf(query)
    if (!queryWords.length) {
      return escapeHtml(text)
    }
    const wordStartRanges = wordStartRangesIn(text, queryWords)
    const ranges = (
      wordStartRanges.length
        ? wordStartRanges
        : firstOccurrenceRangeIn(text, query)
    ).sort((a, b) => a[0] - b[0])
    let result = ''
    let lastIndex = 0
    ranges.forEach(([start, end]) => {
      if (start < lastIndex) {
        return
      }
      result += escapeHtml(text.slice(lastIndex, start))
      result += `<strong class="app-search__match">${escapeHtml(text.slice(start, end))}</strong>`
      lastIndex = end
    })
    return result + escapeHtml(text.slice(lastIndex))
  }

  const rowClassesOf = (rowIndex) =>
    rowIndex % 2 === 1 ? ' app-search__row--alt' : ''

  const noResultsRowHtml = (message) => `
      <li class="app-search__row app-search__row--message">
        <span class="app-search__no-results">${escapeHtml(message)}</span>
      </li>`

  function hideResults(results) {
    results.hidden = true
    results.innerHTML = ''
  }

  return {
    MIN_SEARCH_LENGTH,
    wordsOf,
    escapeHtml,
    jsonIn,
    highlightMatch,
    rowClassesOf,
    noResultsRowHtml,
    hideResults
  }
})()
