---
type: custom
title: Dashboard
text:
  buttons:
    - text: Create an import notification
  filters:
    heading: Filter notifications
    submitText: Search filters
    clearText: Clear filters
    fields:
      - kind: select
        name: filterNotificationType
        label: Notification type
        items:
          - Show all
          - GBN-AG
          - GBN-GP
      - { kind: text, name: filterKeyword, label: Keyword or reference }
      - { kind: text, name: filterCommodity, label: Commodity code or name }
      - kind: select
        name: filterOrigin
        label: Country of origin
        items:
          - Type country name
          - Netherlands
          - Republic of Ireland
      - { kind: text, name: filterConsignee, label: Consignee / Consignor }
      - { kind: text, name: filterDestination, label: Place of destination }
      - kind: select
        name: filterStatus
        label: Status
        items:
          - Show all
          - Draft
          - Submitted
      - { kind: date, name: filterStartDate, label: Start date }
      - { kind: date, name: filterEndDate, label: End date }
  createdFilters:
    heading: Date created
    presetsLabel: Quick presets
    presets:
      - Last 1 hour
      - Last 24 hours
      - Last 7 days
      - Last 30 days
  resultsSummary: 2 results
  sort:
    label: 'Sort by:'
    options:
      - Arrival (newest to oldest)
      - Arrival (oldest to newest)
      - Date created (newest to oldest)
      - Date created (oldest to newest)
  cards:
    - reference: GBN-AG-26-7K8M2P
      links:
        - View
      created: 'Date created: 20 June 2026'
      rows:
        - - { label: Notification type, value: GBN-AG }
          - { label: Commodity, value: Goats and Sheep }
          - { label: Origin, value: Republic of Ireland }
        - - { label: Arrival at destination, value: 21 June 2026 }
          - { label: Consignee, value: Glen Keen Farm }
          - { label: Consignor, value: Monk Park Farm }
        - - { label: Status, value: SUBMITTED, tag: blue }
    - reference: GBN-AG-26-7K8M2S
      links:
        - Copy as new
        - View
      created: 'Date created: 18 June 2026'
      rows:
        - - { label: Notification type, value: GBN-AG }
          - { label: Commodity, value: Cattle }
          - { label: Origin, value: Netherlands }
        - - { label: Arrival at destination, value: 25 June 2026 }
          - { label: Consignee, value: Briarwood Genetics Ltd }
          - { label: Consignor, value: Friesland Bovine Genetics }
        - - { label: Status, value: DRAFT, tag: grey }
---

# Import notification service

The Clear filters link and the Copy as new link lead nowhere in this prototype: Heroku clears filters in a handler that is not a page of this journey.
