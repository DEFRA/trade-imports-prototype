const {
  MIN_SEARCH_LENGTH,
  escapeHtml,
  jsonIn,
  highlightMatch,
  rowClassesOf,
  noResultsRowHtml,
  hideResults
} = window.appSearchResults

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

function showPrefix(prefixes, country) {
  const prefixElement = document.getElementById('region-of-origin-code-prefix')
  if (prefixElement) {
    prefixElement.textContent = prefixes[country] || ''
  }
}

function initCountrySearch(root) {
  const countryOptions = jsonIn(root, '.app-country-search__data')
  const prefixes = jsonIn(root, '.app-country-search__prefixes')
  const input = root.querySelector('.app-search__input')
  const button = root.querySelector('.app-search__button')
  const results = root.querySelector('.app-search__results')
  const status = root.querySelector('.app-country-search__status')
  const valueInput = root.querySelector('.app-country-search__value')
  const searchBox = root.querySelector('.app-search')
  const { noResults, selected, resultsOne, resultsMany } = root.dataset

  let selectedCountry = valueInput.value
  if (selectedCountry) {
    input.value = selectedCountry
    showPrefix(prefixes, selectedCountry)
  }

  function setExpanded(isExpanded) {
    searchBox.classList.toggle('app-search--open', isExpanded)
  }

  function updateValue(country) {
    selectedCountry = country
    valueInput.value = country
    input.value = country
    showPrefix(prefixes, country)
  }

  function closeResults() {
    hideResults(results)
    setExpanded(false)
  }

  function filteredCountries(query) {
    const normalised = query.trim().toLowerCase()
    return sortResults(
      countryOptions.filter((option) => optionMatchesQuery(option, normalised)),
      normalised
    )
  }

  function chooseCountry(country) {
    updateValue(country)
    closeResults()
    status.textContent = selected.replace('{country}', country)
  }

  function resultRow(option, index, query) {
    const selectedClass =
      selectedCountry === option.value
        ? ' app-country-search__option--selected'
        : ''
    return `
      <li class="app-search__row${rowClassesOf(index)}">
        <button type="button" class="app-country-search__option${selectedClass}" data-country="${escapeHtml(option.value)}">
          ${highlightMatch(option.label, query)}
        </button>
      </li>`
  }

  function showMatches(matches, query) {
    results.innerHTML = matches
      .map((option, index) => resultRow(option, index, query))
      .join('')
    results
      .querySelectorAll('.app-country-search__option')
      .forEach((option) => {
        option.addEventListener('click', () =>
          chooseCountry(option.getAttribute('data-country'))
        )
      })
    const announcement = matches.length === 1 ? resultsOne : resultsMany
    status.textContent = announcement.replace('{count}', matches.length)
  }

  function showNoResults() {
    results.innerHTML = noResultsRowHtml(noResults)
    status.textContent = noResults
  }

  function renderResults(query) {
    const trimmed = query.trim()
    if (trimmed.length < MIN_SEARCH_LENGTH) {
      closeResults()
      return
    }
    const matches = filteredCountries(trimmed)
    if (matches.length === 0) {
      showNoResults()
    } else {
      showMatches(matches, trimmed)
    }
    results.hidden = false
    setExpanded(true)
  }

  results.addEventListener('mousedown', (event) => event.preventDefault())

  input.addEventListener('input', () => {
    if (input.value !== selectedCountry) {
      selectedCountry = ''
      valueInput.value = ''
      showPrefix(prefixes, '')
    }
    renderResults(input.value)
  })

  input.addEventListener('focus', () => {
    if (input.value.trim().length >= MIN_SEARCH_LENGTH) {
      renderResults(input.value)
    }
  })

  input.addEventListener('blur', () => {
    window.setTimeout(() => {
      closeResults()
      if (selectedCountry && input.value !== selectedCountry) {
        input.value = selectedCountry
      }
    }, 200)
  })

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeResults()
    }
  })

  button.addEventListener('click', (event) => {
    event.preventDefault()
    renderResults(input.value)
    input.focus()
  })

  root.closest('form').addEventListener('submit', () => {
    if (selectedCountry) {
      return
    }
    const typed = input.value.trim().toLowerCase()
    const exactMatch = countryOptions.find(
      (option) =>
        option.value.toLowerCase() === typed ||
        option.label.toLowerCase() === typed
    )
    if (exactMatch) {
      updateValue(exactMatch.value)
    }
  })
}

window.GOVUKPrototypeKit.documentReady(() => {
  document
    .querySelectorAll('[data-module="app-country-search"]')
    .forEach(initCountrySearch)
})
