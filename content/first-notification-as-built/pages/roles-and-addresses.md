---
type: custom
title: Consignment addresses
text:
  caption: Addresses
  intro: Add all the addresses that are involved in the consignment.
  warning: Providing a false address is an act of fraud
  warningIconFallbackText: Warning
  change: Change
  editDetails: Edit details
  sameAs:
    place-of-origin: Same as place of origin
    consignee: Same as consignee
  sections:
    place-of-origin:
      heading: Place of origin
      hint: The address where the animals begin their journey to Great Britain
      addLink: Add a place of origin
    consignor-or-exporter:
      heading: Consignor
      hint: This is the sender of the consignment.
      addLink: Add a consignor
    consignee:
      heading: Consignee
      hint: This is the receiver or buyer of the consignment being shipped or transported.
      addLink: Add a consignee
    importer:
      heading: Importer
      hint: This is usually the same as the consignee. You can select a different person if needed.
      addLink: Add an importer
    place-of-destination:
      heading: Place of destination
      hint: This is where the animals will be unloaded and accommodated for at least 48 hours. If a health certificate is required, it will show this address.
      addLink: Add a place of destination
    cph:
      heading: County parish holding (CPH) number
      hint: The county parish holding (CPH) number identifies the holding where the animals will be kept.
      addLink: Add a CPH number
    permanent-address:
      heading: Permanent address
      hint: 'A permanent address is where an animal:'
      hintList:
        - will permanently reside
        - can be checked by the Animal and Plant Health Agency (APHA)
      addLink: Add a permanent address
  continue: Save and continue
  saveAndReturn: Save and return to overview
  cancelAndReturn: Cancel and return to overview
  buildDifferences:
    - what: Introduction
      built: Starts with “Add all the addresses that are involved in the consignment.”
      designed: No introduction line.
    - what: Links for a chosen address
      built: “Change” and “Edit details” sit below the address.
      designed: “Change” only, inside the address box.
    - what: Contact address for consignment
      built: This step was de-scoped and is not in the build.
      designed: A “Contact address for consignment” step after Consignment addresses.
---

# Consignment addresses
