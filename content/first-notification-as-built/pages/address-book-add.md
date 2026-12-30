---
type: custom
title: Choose an address type
text:
  caption: Add a new address
  continue: Continue
  categoryOptions:
    - value: origin-and-consignor
      text: Origin or Consignor
      hint: Place of origin, Consignor
    - value: destination-consignee-importer
      text: Destination, Consignee or Importer
      hint: Place of destination, Consignee, Importer
    - value: transporter
      text: Transporter
      hint: Private, Commercial
  errors:
    addressCategory: Select an address type
  buildDifferences:
    - what: Page heading
      built: “Choose an address type”
      designed: “What is the new address for?”
    - what: Choices
      built: 'Three groups: “Origin or Consignor”, “Destination, Consignee or Importer” and “Transporter”.'
      designed: A separate choice for each kind of address.
---

# Choose an address type
