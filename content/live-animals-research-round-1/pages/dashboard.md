---
type: custom
title: Your import notifications
text:
  createNotification: Create a new notification
  cloneCertificate: Clone a certificate
  search:
    heading: Search notifications by
    keyword:
      label: Keywords or notification number
      hint: 'For example: reference, destination, consignor, transporter, documents'
    commodity:
      label: Commodity
      hint: Code or description
    bcpOrPoe:
      label: BCP or POE
      options:
        - { value: '', text: All }
        - { value: heathrow, text: Heathrow Airport - HARC (animals) }
        - { value: gatwick, text: Gatwick Airport (animals) }
        - { value: holyhead, text: Holyhead POE }
    status:
      label: Status
      options:
        - { value: '', text: All }
        - { value: draft, text: Draft }
        - { value: submitted, text: Submitted }
        - { value: in-progress, text: In progress }
        - { value: approved, text: Approved }
        - { value: rejected, text: Rejected }
        - { value: complete, text: Complete }
    origin:
      label: Country of origin
      options:
        - { value: '', text: All }
        - { value: france, text: France }
        - { value: germany, text: Germany }
        - { value: ireland, text: Republic of Ireland }
        - { value: netherlands, text: Netherlands }
        - { value: spain, text: Spain }
    consignee:
      label: Consignee / Importer
    notificationType:
      label: Notification type
      options:
        - { value: '', text: All }
        - { value: cheda, text: CHEDA }
        - { value: chedp, text: CHEDP }
        - { value: chedpp, text: CHEDPP }
    microchip:
      label: Microchip number (CHED-A only)
      options:
        - { value: '', text: All }
    datePresets:
      heading: Arrival / Import date range
      links:
        - Today
        - Tomorrow
        - Next seven days
        - Clear date range
    startDate: Start date range
    endDate: End date range
    dateParts:
      day: Day
      month: Month
      year: Year
      chooseDateFor: Choose date for
    submit: Search
    clear: Clear
  archive: Recover notifications from archive
  resultsLabel: Search results
  sortLabel: 'Sort by:'
  sortOptions:
    - { value: arrival-newest, text: Arrival (newest to oldest) }
    - { value: arrival-oldest, text: Arrival (oldest to newest) }
    - { value: newest, text: Newest first }
    - { value: oldest, text: Oldest first }
  updateSort: Update sort
  results:
    some: '{total} results'
    none: 0 results
  row:
    label: Notification {reference}
    reference: Reference number
    commodity: Commodity
    arrivalDate: Arrival at BCP or POE
    status: CHED status
    consignee: Consignee
    consignor: Consignor
    origin: Origin
    copyAsNew: Copy as new
    viewDetails: View details
    amend: Amend
    showNotification: Show notification
  pagination:
    previous: Previous
    next: Next
---

# Your import notifications
