---
type: custom
title: Arrival details
text:
  caption: Transport and arrival
  arrivalDate:
    label: Arrival date at port of entry
    hint: The expected date of arrival at the port of entry. For example, 27/3/2026
  portOfEntry:
    label: Port of entry
    hint: Select where the transporter will enter with the consignment. Start typing to search by port or airport name or code.
    placeholder: Select a port
    searchButton: Search
    resultsLabel: Port search results
    noResults: No results found
    selected: 'Selected {port}'
    resultsOne: '{count} result available'
    resultsMany: '{count} results available'
  meansOfTransport:
    label: Means of transport to the port of entry
    selectOne: Select one
    options:
      - value: Air
        text: Air
      - value: Rail
        text: Rail
      - value: Road
        text: Road
      - value: Sea
        text: Sea
  transportIdentification:
    label: Transport identification
    hint: 'Enter one of the following:'
    hintList:
      - flight number
      - train number
      - road vehicle registration number
      - vessel name (for ferries, also the road vehicle registration number)
  transportDocumentReference:
    label: Transport document reference
    hint: Enter the reference number on the air waybill, bill of lading, sea waybill, road consignment note (CMR) or other transport document.
  errors:
    meansOfTransport: Select a means of transport to the port of entry
  continue: Save and continue
  saveAndReturn: Save and return to overview
  cancelAndReturn: Cancel and return to overview
  buildDifferences:
    - what: Port of entry hint
      built: Starts “Select where the transporter will enter…”
      designed: Starts “Choose where the transporter will enter…”
    - what: Transport identification hint
      built: “Enter one of the following:”
      designed: “To identify the means of transport, enter (one of the following):”
---

# Arrival details
