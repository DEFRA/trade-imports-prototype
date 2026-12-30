---
type: custom
title: Overview
text:
  commodities:
    heading: Your commodities
    animals:
      summary: Animals summary
      label: Animals
      caption: Total number of animals in this consignment
    packages:
      summary: Packages summary
      label: Packages/boxes
      caption: Total number of packages in this consignment
  tasklistHeading: Notification task list
  status:
    complete: Complete
    todo: To do
  sections:
    about:
      title: 1. About the consignment
      tasks:
        origin: Where is this consignment coming from?
        commodity: What are you importing?
        importReason: Main import reason
    goods:
      title: 2. Description of the goods
      tasks:
        consignmentDetails: Commodity details
        identification: Identification details
        additionalDetails: Additional details
    transport:
      title: 3. Transport and arrival
      tasks:
        arrival: Arrival details
        transitCountries: Transit countries
        transporter: Transport details
    documents:
      title: 4. Documents
      tasks:
        uploadDocuments: Upload documents
    addresses:
      title: 5. Addresses
      tasks:
        rolesAndAddresses: Consignment addresses
  hints:
    rolesAndAddresses: Consignor or Exporter, Consignee, Importer and Place of Destination
  reviewAndSubmit: Review and submit
  returnToDashboard: Return to dashboard
  buildDifferences:
    - what: Task list heading
      built: “Notification task list”
      designed: “Notification tasklist”
    - what: Contact address for consignment
      built: This step was de-scoped and is not in the build.
      designed: A “Contact address for consignment” step after Consignment addresses.
---

# Overview
