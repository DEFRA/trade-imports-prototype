---
type: custom
title: Dashboard
text:
  caption: Dashboard
  intro: Track and manage the import notifications for your organisation.
  buttons:
    - text: Create a new notification
    - text: Create from template
      secondary: true
  glance:
    heading: At a glance
    cards:
      - title: Action needed
        hint: Notifications need urgent action
        figure: '1'
        linkText: View actions
      - title: Status change
        hint: Notifications have been updated
        figure: '2'
        linkText: View changes
      - title: Chosen for inspection
        hint: Sent to BCP for inspection
        figure: '1'
        linkText: View notifications
  notificationsHeading: My notifications
  search:
    label: Search by
    hint: Keyword, notification number, commodity or consignee/importer
  sort:
    label: 'Sort by:'
    options:
      - Arrival (newest to oldest)
      - Arrival (oldest to newest)
  filters:
    groups:
      - fields:
          - kind: select
            name: filterOrigin
            label: Country of origin
            items:
              - Type country name
              - Netherlands
              - Republic of Ireland
      - fields:
          - kind: select
            name: filterStatus
            label: Status
            items:
              - All
              - Draft
              - Submitted
      - fields:
          - kind: select
            name: filterNotificationType
            label: Notification type
            items:
              - All types
              - GBN-AG
              - GBN-GP
      - fields:
          - { kind: text, name: filterDestination, label: Place of destination }
      - fields:
          - kind: select
            name: filterPeriod
            label: Arrival date
            items:
              - All
              - Last 1 hour
              - Last 24 hours
              - Last 7 days
              - Last 30 days
      - fields:
          - { kind: date, name: filterStartDate, label: Start date }
      - fields:
          - { kind: date, name: filterEndDate, label: End date }
  quickFilters:
    - kind: radios
      name: filterActionNeeded
      label: Needs action to avoid delays
      classes: govuk-radios--inline govuk-radios--small
      items:
        - Today (1)
        - Next 3 days (0)
        - Already delayed (1)
    - kind: radios
      name: filterStatusChange
      label: Status changes
      classes: govuk-radios--inline govuk-radios--small
      items:
        - Last 24 hours (0)
        - Last 3 days (2)
  resultsSummary: Show 1-2 of 2 results
  cards:
    - typeLabel: Live animals
      reference: GBN-AG-26-7K8M2P
      links:
        - View notification
      rows:
        - - { label: Commodity, value: Goats and Sheep }
          - { label: Arrival date, value: 21 June 2026 }
          - { label: Consignee, value: Glen Keen Farm }
          - { label: Notification status, value: Action required, tag: red }
        - - { label: Number of animals, value: '12' }
          - { label: Origin, value: Republic of Ireland }
          - { label: Consignor, value: Monk Park Farm }
          - { label: Inspection, value: Required, tag: yellow }
    - typeLabel: Germinal products
      reference: GBN-GP-26-7K8M2Q
      links:
        - View notification
      rows:
        - - { label: Commodity, value: 'Cattle, Semen' }
          - { label: Arrival date, value: 24 June 2026 }
          - { label: Consignee, value: Briarwood Genetics Ltd }
          - { label: Notification status, value: Submitted }
        - - { label: Quantity, value: '10' }
          - { label: Origin, value: Netherlands }
          - { label: Consignor, value: Friesland Bovine Genetics }
          - { label: Inspection, value: Not required, tag: grey }
---

# Import notification service

The Create from template button and the Copy as new link lead nowhere, as in Heroku.
