---
type: custom
title: Review your notification
text:
  cardText:
    change: Change
    error: 'Error:'
    missing: Missing
  notApplicable: Not applicable
  continue: Continue
  recordHeader:
    statuses:
      draft: Draft
    actions:
      copyAsNew: Copy as new
      delete: Delete
    dateCreated: 'Date created:'
    dateCreatedValue: 7 December 2026
    warningFallback: Warning
    importReference:
      title: Import reference numbers
      warning: You must use the correct reference and code on the customs declaration or your consignment will be delayed.
      notificationReference: Notification reference
      customsDocumentCode: Customs document code
      customsDocumentCodeValue: C640
  sections:
    about: 1. About the consignment
    goods: 2. Description of the goods
    transport: 3. Transport and arrival
    documents: 4. Uploaded documents
    addresses: 5. Addresses
  origin:
    title: Origin of import
    error: Complete origin of import
    countryOfOrigin: Country of origin
    regionOfOriginCode: Region of origin code
    internalReference: Internal reference number
  animalDetails:
    title: What are you importing?
    error: Complete what are you importing?
    commodityCode: Commodity code
    commonName: Common name
    species: Species
  importReason:
    title: Main import reason
    error: Complete main import reason
    reason: Main import reason
    purpose: Purpose in the market
    destinationCountry: Destination country
    exitBorderControlPost: Exit border control post
    exitDate: Exit date
    portOfExit: Port of exit
  commodityDetails:
    title: Commodity details
    error: Complete commodity details
    commodityCode: Commodity code
    numberOfAnimals: Number of animals
    numberOfPackages: Number of packages
  commodityCard:
    numberOfAnimals: Number of animals
    numberOfPackages: Number of packages (when required)
    identificationDetails: Identification details
    changeNumberOfAnimals: 'number of animals for {species}'
    changeIdentification: 'identification details for {species}'
  species:
    animalDetails: Animal details
    animal: Animal
    errors:
      numberOfAnimals: 'Enter the number of animals for {species}'
      identifier: 'Enter at least 1 animal identifier for {species}'
  additionalDetails:
    title: Additional details
    error: Complete additional details
    certifiedFor: Certified for
    unweaned: Includes unweaned animals
  arrival:
    title: Arrival details
    error: Complete arrival details
    portOfEntry: Port of entry
    arrivalDate: Arrival date at port of entry
    meansOfTransport: Means of transport to the port of entry
    transportIdentification: Transport identification
    transportDocumentReference: Transport document reference
  transitCountries:
    title: Transit countries
    countries: Countries that the consignment will travel through
  transporter:
    title: Transport details
    error: Complete transport details
    name: Name
    address: Address
    country: Country
    approvalNumber: Approval number
    type: Type
    countries:
      UK: United Kingdom
      DK: Denmark
      PT: Portugal
      RO: Romania
      IE: Republic of Ireland
      SK: Slovakia
      FI: Finland
  documents:
    title: Uploaded documents
    document: 'Document {number}'
    reference: Document reference
    type: Document type
    dateOfIssue: Date of issue
    attachment: Attachment
  addresses:
    title: Consignment addresses
    error: Complete consignment addresses
    permanentAddress:
      title: Permanent address
      address: Address
      animal: '{name} {number}'
  buildDifferences:
    - what: Page heading
      built: The notification reference with its status tag.
      designed: “Review your notification”, with the status and reference above it.
    - what: Actions and reference numbers
      built: “Copy as new” and “Delete” buttons, “Date created”, and an “Import reference numbers” section with the customs document code.
      designed: None of these.
    - what: What are you importing?
      built: Separate “Commodity code”, “Common name” and “Species” rows.
      designed: “Commodity code” (with the common name) and “Species” rows.
    - what: Description of the goods
      built: One card for each commodity code, with each species’ quantities and identification details inside it.
      designed: One “Commodity details” card, then a card for each species.
    - what: Arrival details
      built: “Arrival date at port of entry”
      designed: “Arrival date at destination”
    - what: Section 5 heading
      built: “5. Addresses”
      designed: “5. Consignment addresses”
    - what: Contact address for consignment
      built: This step was de-scoped and is not in the build.
      designed: A “Contact address for consignment” step after Consignment addresses.
---

# Review your notification
