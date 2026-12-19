const {
  MIN_SEARCH_LENGTH,
  wordsOf,
  escapeHtml,
  jsonIn,
  highlightMatch,
  rowClassesOf,
  noResultsRowHtml,
  hideResults
} = window.appSearchResults

const commodityLabelOf = (commodity) => `${commodity.name} (${commodity.code})`

const speciesOptionLabelOf = (commodity, species) =>
  `${species.commonName || commodity.name} (${species.label})`

function selectedChipLabelOf(commodity, species) {
  const commonName = String(species.commonName || '').trim()
  const repeatsAName = [commodity.name, species.label].some(
    (text) =>
      String(text || '')
        .trim()
        .toLowerCase() === commonName.toLowerCase()
  )
  return !commonName || repeatsAName
    ? species.label
    : `${commonName} (${species.label})`
}

function textMatchesQuery(text, query) {
  const queryWords = wordsOf(query)
  if (!queryWords.length) {
    return false
  }
  const textWords = wordsOf(text)
  if (queryWords.length === 1) {
    return textWords.some((word) => word.startsWith(queryWords[0]))
  }
  for (let index = 0; index <= textWords.length - queryWords.length; index++) {
    const isMatch = queryWords.every((queryWord, offset) =>
      textWords[index + offset].startsWith(queryWord)
    )
    if (isMatch) {
      return true
    }
  }
  return false
}

function speciesMatchesQuery(species, query) {
  return [species.label, species.commonName, ...(species.searchTerms || [])]
    .filter(Boolean)
    .some((value) => textMatchesQuery(value, query))
}

function codeMatchesQuery(commodity, query) {
  const codeQuery = query.toLowerCase().replace(/[.\s]/g, '')
  if (!codeQuery) {
    return false
  }
  return [commodity.code, ...(commodity.codes || [])].some((code) =>
    code.toLowerCase().startsWith(codeQuery)
  )
}

function commodityMatchesQuery(commodity, query) {
  const names = [commodity.name, ...(commodity.searchTerms || [])]
  return (
    names.some((name) => textMatchesQuery(name, query)) ||
    codeMatchesQuery(commodity, query)
  )
}

function speciesMatchingQuery(commodity, query) {
  return commodityMatchesQuery(commodity, query)
    ? commodity.species
    : commodity.species.filter((species) => speciesMatchesQuery(species, query))
}

function visibleCommodityGroups(commodities, query) {
  const normalisedQuery = query.trim().toLowerCase()
  if (normalisedQuery.length < MIN_SEARCH_LENGTH) {
    return []
  }
  return commodities
    .map((commodity) => ({
      commodity,
      species: speciesMatchingQuery(commodity, normalisedQuery)
    }))
    .filter((group) => group.species.length > 0)
}

function selectedSpeciesKeysIn(root) {
  return jsonIn(root, '.app-search__initial', []).filter(
    (value) => typeof value === 'string' && value.startsWith('species:')
  )
}

function addCommonNamesToSearchTerms(commodities, namesBySpeciesId) {
  commodities.forEach((commodity) => {
    commodity.species.forEach((species) => {
      const names = namesBySpeciesId[species.id]
      if (!Array.isArray(names)) {
        return
      }
      const searchTerms = species.searchTerms || []
      const known = new Set(searchTerms.map((term) => term.toLowerCase()))
      const newNames = names.filter((name) => !known.has(name.toLowerCase()))
      species.searchTerms = [...searchTerms, ...newNames]
    })
  })
}

function initCommoditySearch(root) {
  const find = (selector) => root.querySelector(selector)
  const input = find('.app-search__input')
  const button = find('.app-search__button')
  const results = find('.app-search__results')
  const status = find('.app-search__status')
  const speciesInput = find('.app-search__species-value')
  const selectionsInput = find('.app-search__selections-value')
  const commodityIdInput = find('.app-search__commodity-id')
  const commodityCodeInput = find('.app-search__commodity-code')
  const selectedPanel = find('.app-search__selected')
  const selectedHeading = find('.app-search__selected-heading')
  const selectedList = find('.app-search__selected-list')
  const clearAllButton = find('.app-search__selected-clear')
  const words = root.dataset
  const commodities = jsonIn(root, '.app-search__data', [])
  const selectedValues = new Set(selectedSpeciesKeysIn(root))
  let commonNamesRequested = false

  const fill = (template, values) =>
    Object.entries(values).reduce(
      (text, [key, value]) => text.replace(`{${key}}`, value),
      template
    )

  function speciesById(speciesId) {
    for (const commodity of commodities) {
      const species = commodity.species.find((item) => item.id === speciesId)
      if (species) {
        return { commodity, species }
      }
    }
    return null
  }

  const selectedMatches = () =>
    [...selectedValues]
      .map((value) => ({
        value,
        match: speciesById(value.slice('species:'.length))
      }))
      .filter(({ match }) => match)

  function updateHiddenFields() {
    const matches = selectedMatches().map(({ match }) => match)
    const primary = matches.length ? matches[0].commodity : null
    commodityIdInput.value = primary ? primary.id : ''
    commodityCodeInput.value = primary ? primary.code : ''
    speciesInput.value = JSON.stringify(
      matches.map(({ species }) => species.id)
    )
    selectionsInput.value = JSON.stringify(
      matches.map(({ commodity, species }) => ({
        type: 'species',
        commodityId: commodity.id,
        commodityCode: commodity.code,
        speciesId: species.id
      }))
    )
  }

  function announce(message) {
    status.textContent = message
  }

  function announceSelectionCount() {
    const count = selectedValues.size
    if (count === 0) {
      announce('')
      return
    }
    const template = count === 1 ? words.optionSelected : words.optionsSelected
    announce(fill(template, { count }))
  }

  function selectedGroups() {
    const groups = new Map()
    selectedMatches().forEach(({ value, match }) => {
      const { commodity, species } = match
      if (!groups.has(commodity.id)) {
        groups.set(commodity.id, { commodity, items: [] })
      }
      groups.get(commodity.id).items.push({
        value,
        chipLabel: selectedChipLabelOf(commodity, species)
      })
    })
    return [...groups.values()]
  }

  function chipHtml({ value, chipLabel }) {
    const removeLabel = escapeHtml(fill(words.remove, { label: chipLabel }))
    return `
      <div class="app-search__selected-item">
        <span class="app-search__selected-label">${escapeHtml(chipLabel)}</span>
        <button class="app-search__selected-remove" type="button" data-selection-value="${escapeHtml(value)}" aria-label="${removeLabel}">
          <span class="govuk-visually-hidden">${removeLabel}</span>
        </button>
      </div>`
  }

  function renderSelectedPanel() {
    const count = selectedValues.size
    const hasSelections = count > 0
    selectedPanel.hidden = !hasSelections
    selectedPanel.classList.toggle(
      'app-search__selected--visible',
      hasSelections
    )
    clearAllButton.hidden = !hasSelections
    selectedHeading.textContent = hasSelections
      ? fill(words.selectedCount, { count })
      : ''
    selectedList.innerHTML = hasSelections
      ? selectedGroups()
          .map(
            ({ commodity, items }) => `
      <li class="app-search__selected-entry">
        <p class="app-search__selected-entry-label">
          <strong class="app-search__selected-entry-name">${escapeHtml(commodityLabelOf(commodity))}</strong>:
        </p>
        <div class="app-search__selected-chips">${items.map(chipHtml).join('')}</div>
      </li>`
          )
          .join('')
      : ''
  }

  const closeResults = () => hideResults(results)

  const commodityHeaderRow = (labelHtml, rowIndex) => `
      <li class="app-search__row app-search__row--commodity-header${rowClassesOf(rowIndex)}">
        <span class="app-search__row-label app-search__row-label--heading">${labelHtml}</span>
      </li>`

  function speciesRow({ commodity, species, rowIndex, query }) {
    const checkboxId = `commodity-species-${species.id}`
    const selectionValue = `species:${species.id}`
    const isChecked = selectedValues.has(selectionValue)
    const labelHtml = highlightMatch(
      speciesOptionLabelOf(commodity, species),
      query
    )
    return `
      <li class="app-search__row app-search__row--species${rowClassesOf(rowIndex)}">
        <div class="govuk-checkboxes app-search__checkbox-item">
          <div class="govuk-checkboxes__item">
            <input class="govuk-checkboxes__input app-search__checkbox-input" id="${checkboxId}" name="commodity-selection" type="checkbox" value="${selectionValue}" data-row-type="species" data-commodity-id="${commodity.id}" ${isChecked ? 'checked' : ''}>
            <label class="govuk-checkboxes__label app-search__row-label" for="${checkboxId}">
              <span class="app-search__row-text">${labelHtml}</span>
            </label>
          </div>
        </div>
      </li>`
  }

  function showNoResults() {
    results.innerHTML = noResultsRowHtml(words.noResults)
    announce(words.noResults)
  }

  function showGroups(groups, query) {
    let rowIndex = 0
    let speciesRowCount = 0
    const rows = []
    groups.forEach(({ commodity, species }) => {
      rows.push(
        commodityHeaderRow(
          highlightMatch(commodityLabelOf(commodity), query),
          rowIndex++
        )
      )
      species.forEach((item) => {
        rows.push(
          speciesRow({ commodity, species: item, rowIndex: rowIndex++, query })
        )
        speciesRowCount += 1
      })
    })
    results.innerHTML = rows.join('')
    if (selectedValues.size > 0) {
      announceSelectionCount()
    } else {
      announce(fill(words.resultsAvailable, { count: speciesRowCount }))
    }
  }

  function renderResults(query) {
    const trimmedQuery = query.trim()
    if (trimmedQuery.length < MIN_SEARCH_LENGTH) {
      closeResults()
      return
    }
    const groups = visibleCommodityGroups(commodities, query)
    if (groups.length === 0) {
      showNoResults()
    } else {
      showGroups(groups, trimmedQuery)
    }
    results.hidden = false
  }

  function refreshSelection() {
    updateHiddenFields()
    renderSelectedPanel()
  }

  function toggleSelection(value, checked) {
    if (checked) {
      selectedValues.add(value)
    } else {
      selectedValues.delete(value)
    }
    refreshSelection()
    renderResults(input.value)
    announceSelectionCount()
  }

  function removeSelection(value) {
    selectedValues.delete(value)
    refreshSelection()
    closeResults()
    announceSelectionCount()
  }

  function clearAllSelections() {
    selectedValues.clear()
    refreshSelection()
    closeResults()
    announce('')
  }

  function loadCommonNames() {
    const commonNamesUrl = words.commonNamesUrl
    if (commonNamesRequested || !commonNamesUrl) {
      return
    }
    commonNamesRequested = true
    fetch(commonNamesUrl)
      .then((response) =>
        response.ok
          ? response.json()
          : Promise.reject(new Error(`HTTP ${response.status}`))
      )
      .then((data) => {
        addCommonNamesToSearchTerms(commodities, data.names || {})
        root.dataset.commonNamesLoaded = 'true'
        if (!results.hidden && input.value.trim().length >= MIN_SEARCH_LENGTH) {
          renderResults(input.value)
        }
      })
      .catch((error) => {
        console.warn(
          `Common names not loaded from ${commonNamesUrl}; search uses the names on the page`,
          error
        )
      })
  }

  results.addEventListener('change', (event) => {
    const checkbox = event.target.closest('.app-search__checkbox-input')
    if (checkbox) {
      toggleSelection(checkbox.value, checkbox.checked)
    }
  })

  selectedList.addEventListener('click', (event) => {
    const removeButton = event.target.closest('.app-search__selected-remove')
    if (removeButton) {
      event.preventDefault()
      removeSelection(removeButton.dataset.selectionValue)
    }
  })

  clearAllButton.addEventListener('click', (event) => {
    event.preventDefault()
    clearAllSelections()
  })

  input.addEventListener('input', () => {
    loadCommonNames()
    renderResults(input.value)
  })

  input.addEventListener('focus', () => {
    loadCommonNames()
    if (input.value.trim().length >= MIN_SEARCH_LENGTH) {
      renderResults(input.value)
    }
  })

  document.addEventListener('click', (event) => {
    if (!root.contains(event.target)) {
      closeResults()
    }
  })

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeResults()
    }
  })

  button.addEventListener('click', (event) => {
    event.preventDefault()
    if (input.value.trim().length >= MIN_SEARCH_LENGTH) {
      renderResults(input.value)
      input.focus()
    }
  })

  refreshSelection()
  if (input.value.trim().length >= MIN_SEARCH_LENGTH) {
    renderResults(input.value)
  }
}

window.GOVUKPrototypeKit.documentReady(() => {
  document
    .querySelectorAll('[data-module="app-commodity-search"]')
    .forEach(initCommoditySearch)
})
