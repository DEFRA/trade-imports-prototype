---
type: custom
text:
  intro: Manage your addresses for use across all your import notifications
  addAddress: Add a new address
  banner:
    added: '{name} address added to your address book.'
    addedWithoutName: Address added to your address book.
    updated: '{name} address updated.'
    updatedWithoutName: Address updated.
    deleted: '{name} address deleted.'
    deletedWithoutName: Address deleted.
  searchLabel: Search address book
  searchHint: Name, address or country
  searchButton: Search
  typeLabel: Filter by type
  allTypes: All types
  applyFilter: Apply filter
  categories:
    - id: origin-and-consignor
      label: Origin and Consignor
      heading: Origin and Consignor addresses
    - id: destination-consignee-importer
      label: Destination, Consignee and Importer
      heading: Destination, Consignee and Importer addresses
    - id: transporter
      label: Transporter
      heading: Transporter addresses
    - id: branch
      label: Branch
      heading: Branch addresses
  results:
    one: 'Showing {from}-{to} of {total}'
    other: 'Showing {from}-{to} of {total}'
  noResults: Showing 0 of 0
  previous: Previous
  next: Next
  table:
    name: Name
    type: Type
    address: Address
    approvalNumber: Approval number
    country: Country
    action: Action
    view: View
  listDesign:
    typeOrder:
      - id: place-of-origin
        text: Place of origin
      - id: consignor
        text: Consignor
      - id: place-of-destination
        text: Place of destination
      - id: consignee
        text: Consignee
      - id: importer
        text: Importer
      - id: commercial-transporter
        text: Commercial transporter
      - id: private-transporter
        text: Private transporter
      - id: branch-address
        text: Branch
    approvalNotApplicable: Not applicable
    approvalNotProvided: Not provided
    clearFilters: Clear search and filter
    searchSummary:
      one: '{count} result'
      other: '{count} results'
      forSearchText: 'for "{search}" across addresses and transporters'
    tabs:
      addresses:
        label: Addresses
        labelWithCount: 'Addresses ({count})'
        heading: Addresses
        caption: Your addresses
        results:
          one: 'Showing {from} to {to} of {total} address'
          other: 'Showing {from} to {to} of {total} addresses'
        noResults: No addresses match your search
      transporters:
        label: Transporters
        labelWithCount: 'Transporters ({count})'
        heading: Transporters
        caption: Your transporters
        results:
          one: 'Showing {from} to {to} of {total} transporter'
          other: 'Showing {from} to {to} of {total} transporters'
        noResults: No transporters match your search
---

# Address book
