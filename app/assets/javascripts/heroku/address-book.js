//
// Address book — filter table by search and type; manual address entry on lookup page
//

function normaliseSearchText (value) {
  return (value || '').trim().toLowerCase()
}

function escapeHtml (value) {
  return (value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function buildAddressBookResultsText (count) {
  if (!count) {
    return 'Showing 0 of 0'
  }

  return `Showing 1-${count} of ${count}`
}

function getAddressBookAddresses (root) {
  const dataEl = root.querySelector('.app-address-book-page__addresses-data')

  if (!dataEl) {
    return []
  }

  try {
    const parsed = JSON.parse(dataEl.textContent)

    return Array.isArray(parsed) ? parsed : []
  } catch (error) {
    return []
  }
}

function formatMultilineCell (lines, joinWithComma) {
  const safeLines = Array.isArray(lines) ? lines.filter(Boolean) : []

  if (!safeLines.length) {
    return ''
  }

  const separator = joinWithComma ? ',<br>' : '<br>'

  return `<p class="app-address-book-table__address-lines">${safeLines.map(escapeHtml).join(separator)}</p>`
}

function formatAddressBookCell (address) {
  const lines = Array.isArray(address.addressLines) ? address.addressLines.filter(Boolean) : []

  if (!lines.length) {
    return escapeHtml(address.address)
  }

  return formatMultilineCell(lines, true)
}

function formatNameCell (address) {
  const lines = Array.isArray(address.nameLines) ? address.nameLines.filter(Boolean) : []

  if (lines.length > 1) {
    return formatMultilineCell(lines, false)
  }

  return escapeHtml(address.name)
}

function formatTypeCell (address) {
  const labels = Array.isArray(address.typeLabels)
    ? address.typeLabels.filter(Boolean)
    : []

  if (labels.length) {
    return escapeHtml(labels.join(', '))
  }

  return escapeHtml(address.typeLabel)
}

function createAddressBookRow (address, options = {}) {
  if (options.layout === 'transporter') {
    return `
      <tr
        class="govuk-table__row app-address-book-table__row"
        data-address-row
        data-search-text="${escapeHtml(address.searchText)}"
        data-address-type="${escapeHtml(address.type)}"
        data-address-category="${escapeHtml(address.category || '')}"
      >
        <td class="govuk-table__cell app-address-book-table__cell">${formatNameCell(address)}</td>
        <td class="govuk-table__cell app-address-book-table__cell">${formatAddressBookCell(address)}</td>
        <td class="govuk-table__cell app-address-book-table__cell">${escapeHtml(address.approvalNumber)}</td>
        <td class="govuk-table__cell app-address-book-table__cell">${escapeHtml(address.typeLabel)}</td>
        <td class="govuk-table__cell app-address-book-table__cell app-address-book-table__cell--action">
          <a class="govuk-link" href="${escapeHtml(address.viewHref || '#')}">View</a>
        </td>
      </tr>
    `
  }

  return `
    <tr
      class="govuk-table__row app-address-book-table__row"
      data-address-row
      data-search-text="${escapeHtml(address.searchText)}"
      data-address-type="${escapeHtml((address.types || [address.type]).filter(Boolean).join(','))}"
      data-address-category="${escapeHtml(address.category || '')}"
    >
      <td class="govuk-table__cell app-address-book-table__cell">${formatNameCell(address)}</td>
      <td class="govuk-table__cell app-address-book-table__cell">${formatTypeCell(address)}</td>
      <td class="govuk-table__cell app-address-book-table__cell">${formatAddressBookCell(address)}</td>
      <td class="govuk-table__cell app-address-book-table__cell">${escapeHtml(address.country)}</td>
      <td class="govuk-table__cell app-address-book-table__cell app-address-book-table__cell--action">
        <a class="govuk-link" href="${escapeHtml(address.viewHref || '#')}">View</a>
      </td>
    </tr>
  `
}

const LIVE_SEARCH_DELAY = 500

function debounce (callback, delay) {
  let timer

  return () => {
    window.clearTimeout(timer)
    timer = window.setTimeout(callback, delay)
  }
}

// Address book versions that filter on the server: after a pause in typing,
// fetch the page for the new search and swap in the results section, keeping
// focus in the search box. Without JavaScript the form submits as normal.
function initAddressBookLiveSearch (form) {
  const input = form.querySelector('.app-address-book-page__search-input')
  const results = form.querySelector('[data-address-book-live-results]')
  const status = form.querySelector('[data-address-book-live-status]')

  if (!input || !results || !window.fetch || !window.DOMParser) {
    return
  }

  let requestNumber = 0

  input.addEventListener('input', debounce(() => {
    // Keep the tab and the type filter that are already applied (in the URL),
    // not a dropdown choice that has not been applied yet
    const url = new URL(window.location.href)
    const query = input.value.trim()
    const thisRequest = ++requestNumber

    if (query) {
      url.searchParams.set('search', query)
    } else {
      url.searchParams.delete('search')
    }

    url.searchParams.delete('page')

    window.fetch(url.pathname + url.search, { credentials: 'same-origin' })
      .then((response) => response.ok ? response.text() : Promise.reject(new Error('Search failed')))
      .then((html) => {
        if (thisRequest !== requestNumber) {
          return
        }

        const page = new window.DOMParser().parseFromString(html, 'text/html')
        const newResults = page.querySelector('[data-address-book-live-results]')

        if (!newResults) {
          return
        }

        results.innerHTML = newResults.innerHTML
        window.history.replaceState(null, '', url.pathname + url.search)

        if (status) {
          const summary = results.querySelector('.govuk-body')

          status.textContent = summary
            ? summary.textContent.replace('Clear search and filter', '').replace(/\s+/g, ' ').trim()
            : ''
        }
      })
      .catch(() => {})
  }, LIVE_SEARCH_DELAY))
}

function initAddressBookSearch (root) {
  const allAddresses = getAddressBookAddresses(root)
  const input = document.querySelector('.app-address-book-page__search-input')
  const button = document.querySelector('.app-address-book-page__search-button')
  const typeSelect = document.querySelector('.app-address-book-page__type-select')
  const tableBody = root.querySelector('[data-address-book-results]')
  const resultsCount = root.querySelector('[data-address-book-results-count]')
  const pagination = root.querySelector('.app-address-book-page__pagination')
  const category = root.getAttribute('data-address-category') || ''

  if (!input || !tableBody || !resultsCount || !allAddresses.length) {
    return
  }

  const defaultRowsHtml = tableBody.innerHTML
  const defaultResultsText = resultsCount.textContent
  const filterForm = document.querySelector('.app-address-book-page__filter')
  const searchSummary = document.querySelector('[data-address-book-search-summary]')
  const searchSummaryTotal = document.querySelector('[data-address-book-search-total]')
  const searchSummaryText = document.querySelector('[data-address-book-search-text]')
  const searchClear = document.querySelector('[data-address-book-search-clear]')
  const tabLinks = Array.from(document.querySelectorAll('[data-address-book-tab]'))
  // Where there is an "Apply filter" button, the type filter only takes effect
  // when the button is pressed (not as soon as an option is picked).
  const applyFilterButton = document.querySelector('[data-address-book-apply-filter]')
  let appliedType = typeSelect ? typeSelect.value : ''

  function hasActiveFilters () {
    return Boolean(normaliseSearchText(input.value) || appliedType)
  }

  function addressMatchesTypeFilter (address, type) {
    if (!type) {
      return true
    }

    if (category === 'transporter' || address.category === 'transporter' || address.type === 'transporter') {
      return address.typeLabel === type
    }

    const addressTypes = Array.isArray(address.types) && address.types.length
      ? address.types
      : [address.type].filter(Boolean)

    return addressTypes.includes(type)
  }

  function addressIsInCategory (address, categoryId) {
    const categoryIds = Array.isArray(address.categoryIds) && address.categoryIds.length
      ? address.categoryIds
      : [address.category].filter(Boolean)

    return categoryIds.includes(categoryId)
  }

  // Search covers every tab: show the total and how many matches each tab holds.
  function updateSearchSummary () {
    if (!searchSummary) {
      return
    }

    const query = normaliseSearchText(input.value)
    const matches = query
      ? allAddresses.filter((address) => normaliseSearchText(address.searchText).includes(query))
      : []

    tabLinks.forEach((tab) => {
      const tabCategory = tab.getAttribute('data-address-book-tab')
      const count = tab.querySelector('[data-address-book-tab-count]')

      if (count) {
        count.textContent = query
          ? ` (${matches.filter((address) => addressIsInCategory(address, tabCategory)).length})`
          : ''
      }

      try {
        const url = new URL(tab.getAttribute('href'), window.location.href)

        if (query) {
          url.searchParams.set('search', input.value.trim())
        } else {
          url.searchParams.delete('search')
        }

        tab.setAttribute('href', url.pathname + url.search)
      } catch (error) {}
    })

    searchSummary.hidden = !query

    if (!query) {
      return
    }

    const total = matches.filter((address) => tabLinks.some((tab) => addressIsInCategory(address, tab.getAttribute('data-address-book-tab')))).length

    searchSummaryTotal.textContent = total === 1 ? '1 address' : (total ? `${total} addresses` : 'No addresses')
    searchSummaryText.textContent = `${total === 1 ? 'matches' : 'match'} "${input.value.trim()}"`
  }

  function getFilteredAddresses () {
    const query = normaliseSearchText(input.value)
    const type = appliedType

    return allAddresses.filter((address) => {
      if (category && !addressIsInCategory(address, category)) {
        return false
      }

      if (!addressMatchesTypeFilter(address, type)) {
        return false
      }

      if (query && !normaliseSearchText(address.searchText).includes(query)) {
        return false
      }

      return true
    })
  }

  function renderFilteredAddresses (addresses) {
    tableBody.innerHTML = addresses.map((address) => createAddressBookRow(address, {
      layout: category === 'transporter' ? 'transporter' : 'default'
    })).join('')
    resultsCount.textContent = !addresses.length && searchSummary
      ? 'No matching addresses in this tab'
      : buildAddressBookResultsText(addresses.length)

    if (pagination) {
      pagination.hidden = true
    }
  }

  function restoreDefaultView () {
    tableBody.innerHTML = defaultRowsHtml

    if (resultsCount) {
      resultsCount.textContent = defaultResultsText
    }

    if (pagination) {
      pagination.hidden = false
    }
  }

  function applyFilters () {
    updateSearchSummary()

    if (!hasActiveFilters()) {
      restoreDefaultView()
      return
    }

    renderFilteredAddresses(getFilteredAddresses())
  }

  // With an "Apply filter" button (the newer address book), results update
  // after a pause in typing, not on every key press. The type filter still
  // waits for its button.
  if (applyFilterButton) {
    input.addEventListener('input', debounce(applyFilters, LIVE_SEARCH_DELAY))
  } else {
    input.addEventListener('input', applyFilters)
  }

  // A submit button is handled by the form's submit listener below
  if (button && button.type !== 'submit') {
    button.addEventListener('click', () => {
      applyFilters()
      input.focus()
    })
  }

  if (typeSelect && !applyFilterButton) {
    typeSelect.addEventListener('change', () => {
      appliedType = typeSelect.value
      applyFilters()
    })
  }

  if (searchClear) {
    searchClear.addEventListener('click', (event) => {
      event.preventDefault()
      input.value = ''
      applyFilters()
      input.focus()
    })
  }

  if (filterForm) {
    filterForm.addEventListener('submit', (event) => {
      event.preventDefault()
      appliedType = typeSelect ? typeSelect.value : ''
      applyFilters()
    })
  }

  if (hasActiveFilters()) {
    applyFilters()
  }
}

window.GOVUKPrototypeKit.documentReady(() => {
  document.querySelectorAll('[data-module="app-address-book-search"]').forEach(initAddressBookSearch)
  document.querySelectorAll('[data-module="app-address-book-live-search"]').forEach(initAddressBookLiveSearch)
})
