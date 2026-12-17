---
type: custom
title: Notification details
text:
  caption: Dashboard
  continueText: Continue
  deleteText: Delete
  deleteDialog:
    heading: Delete this notification?
    body: This will remove the notification from your dashboard. You cannot undo this action.
    confirmText: Yes, delete
    cancelText: Cancel
  dateCreatedLabel: 'Date created:'
  dateCreated: 20 June 2026
  summarySections:
    - title: Where is this consignment coming from?
      rows:
        - { key: Country of origin, value: Republic of Ireland }
        - { key: Region of origin, value: Not provided }
    - title: Additional information details
      rows:
        - { key: Purpose of the consignment, value: Not yet provided }
    - title: Main reason for importing the animals
      rows:
        - { key: Reason for import, value: Internal market }
    - title: Addresses
      rows:
        - { key: Consignor, value: Monk Park Farm }
        - { key: Consignee, value: Glen Keen Farm }
    - title: Transport details
      rows:
        - { key: Port of entry, value: Holyhead }
        - { key: Arrival date, value: 21 June 2026 }
  tableCards:
    - title: Your commodities
      headings:
        - Animal
        - Ear tag
        - Passport
      rows:
        - [Goat 1, UK123456 00001, Not provided]
    - title: Wood packaging material
      headings:
        - Description
        - EPPO code
        - Count
        - Country of origin
        - ISPM 15 marked
      rows:
        - [Pallet, Not provided, '1', Republic of Ireland, 'Yes']
    - title: Accompanying documents
      headings:
        - Document type
        - Document reference
        - Valid until
        - Attachments
      rows:
        - [Veterinary health certificate, VHC-0001, 30 June 2026, Not provided]
---

# Notification details

The Continue button leads nowhere: Heroku sends it to the amend flow of the notification, which this journey does not have.
