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

  function optionMatchesQuery(option, query) {
    const parentMatches = Boolean(
      option.parent && option.parent.toLowerCase().includes(query)
    )
    return option.label.toLowerCase().includes(query) || parentMatches
  }

  function sortKeyOf(option, query) {
    if (!option.parent) {
      return { tier: 0, group: '', label: option.label }
    }
    const parentMatches = option.parent.toLowerCase().includes(query)
    return {
      tier: parentMatches ? 1 : 2,
      group: option.parent,
      label: option.label
    }
  }

  function sortResults(options, query) {
    return [...options].sort((left, right) => {
      const leftKey = sortKeyOf(left, query)
      const rightKey = sortKeyOf(right, query)
      if (leftKey.tier !== rightKey.tier) {
        return leftKey.tier - rightKey.tier
      }
      if (leftKey.group !== rightKey.group) {
        return leftKey.group.localeCompare(rightKey.group)
      }
      return leftKey.label.localeCompare(rightKey.label)
    })
  }

  const rankedMatches = (options, query) => {
    const normalised = query.trim().toLowerCase()
    return sortResults(
      options.filter((option) => optionMatchesQuery(option, normalised)),
      normalised
    )
  }

  const noAction = () => {}
  const neverLocked = () => false
  const neverSelected = () => false

  function wireSearchBox({
    input,
    button,
    resultsList,
    searchBox,
    status,
    matchesFor,
    onChoose,
    rowText,
    texts,
    isSelected = neverSelected,
    isLocked = neverLocked,
    onLocked = noAction,
    onInput = noAction,
    onBlur = noAction
  }) {
    const setExpanded = (isExpanded) =>
      searchBox.classList.toggle('app-search--open', isExpanded)

    function closeResults() {
      hideResults(resultsList)
      setExpanded(false)
    }

    function resultRowHtml(match, index, query) {
      const selectedClass = isSelected(match)
        ? ' app-country-search__option--selected'
        : ''
      return `
      <li class="app-search__row${rowClassesOf(index)}">
        <button type="button" class="app-country-search__option${selectedClass}">
          ${highlightMatch(rowText(match), query)}
        </button>
      </li>`
    }

    function showMatches(matches, query) {
      resultsList.innerHTML = matches
        .map((match, index) => resultRowHtml(match, index, query))
        .join('')
      resultsList
        .querySelectorAll('.app-country-search__option')
        .forEach((option, index) => {
          option.addEventListener('click', () => onChoose(matches[index]))
        })
      const announcement =
        matches.length === 1 ? texts.resultsOne : texts.resultsMany
      status.textContent = announcement.replace('{count}', matches.length)
    }

    function showNoResults() {
      resultsList.innerHTML = noResultsRowHtml(texts.noResults)
      status.textContent = texts.noResults
    }

    function renderResults(query) {
      const trimmed = query.trim()
      if (isLocked() || trimmed.length < MIN_SEARCH_LENGTH) {
        closeResults()
        return
      }
      const matches = matchesFor(trimmed)
      if (matches.length === 0) {
        showNoResults()
      } else {
        showMatches(matches, trimmed)
      }
      resultsList.hidden = false
      setExpanded(true)
    }

    resultsList.addEventListener('mousedown', (event) => event.preventDefault())

    input.addEventListener('input', () => {
      onInput()
      renderResults(input.value)
    })

    input.addEventListener('focus', () => {
      if (isLocked()) {
        onLocked()
      } else if (input.value.trim().length >= MIN_SEARCH_LENGTH) {
        renderResults(input.value)
      }
    })

    input.addEventListener('blur', () => {
      window.setTimeout(() => {
        closeResults()
        onBlur()
      }, 200)
    })

    input.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        closeResults()
      }
    })

    button.addEventListener('click', (event) => {
      event.preventDefault()
      if (isLocked()) {
        onLocked()
        return
      }
      renderResults(input.value)
      input.focus()
    })

    return { closeResults }
  }

  return {
    MIN_SEARCH_LENGTH,
    wordsOf,
    escapeHtml,
    jsonIn,
    highlightMatch,
    rowClassesOf,
    noResultsRowHtml,
    hideResults,
    rankedMatches,
    wireSearchBox
  }
})()
