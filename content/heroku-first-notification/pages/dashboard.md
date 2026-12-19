---
type: custom
title: Dashboard
text:
  caption: Dashboard
  createNotification: Create a new notification
  glance:
    heading: At a glance
    cards:
      alerts:
        title: Alerts
        count: '0'
        icon: alert
        link: View alerts
      errors:
        title: Errors
        count: '0'
        icon: error
        link: View errors
      messages:
        title: Messages
        count: '0'
        icon: message
        link: View messages
  notifications:
    heading: My notifications
  filters:
    label: Filter notifications
    searchBy:
      summary: Search by
      keyword: Keyword or notification number
      commodity: Commodity code or name
      consignee: Consignee/Importer
    status:
      summary: Status
      label: Status
      options:
        - { value: '', text: Select one }
        - { value: draft, text: Draft }
        - { value: submitted, text: Submitted }
        - { value: in-progress, text: In progress }
        - { value: approved, text: Approved }
        - { value: action-required, text: Action required }
        - { value: rejected, text: Rejected }
        - { value: complete, text: Complete }
    byDate:
      summary: By date
      legend: Choose a date range
      options:
        - { value: today, text: Today }
        - { value: tomorrow, text: Tomorrow }
        - { value: next-seven-days, text: Next seven days }
      rangeTitle: Select date range
      rangeHint: For example, 27/3/2026
      startDate: Start date
      endDate: End date
  sortLabel: 'Sort by:'
  results:
    some: Show {start}-{end} of {total} results
    none: Show 0 of 0 results
  card:
    label: Notification {reference}
    copyAsNew: Copy as new
    view: View
    commodity: Commodity
    status: Status
    origin: Origin
    arrivalDate: Arrival date at destination
  pagination:
    previous: Previous
    next: Next
---

# Import notification service
