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
  deleteNotification: Delete
  template:
    heading: Review your template
    save: Save template
  amend:
    changedHeading: Review before re-submitting
  recordHeader:
    statuses:
      draft: Draft
      submitted: Submitted
      action-required: Submitted
      submission-complete: Past
    dateCreated: 'Date created:'
    dateSubmitted: 'Date submitted:'
    actions:
      amend: Amend
      makeTemplate: Make template
      copyAsNew: Copy as new
      delete: Delete
    actionsMenu: Actions
    warningFallback: Warning
    warnings:
      identificationAndCertificate: You need to complete animal identifiers and upload a health certificate
      identification: You need to complete animal identifiers
      certificate: You need to upload a health certificate
      missingInformation: You need to complete missing information before import
    importReference:
      title: Import reference number
      warning: You must use the correct reference on the customs declaration or your consignment will be delayed.
      notificationReference: Notification reference
      copy: Copy
      copyHidden: notification reference
      copied: Copied
      copiedStatus: Notification reference copied
      copyFailed: Notification reference could not be copied. Select the text and copy it instead.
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
    germinalQuantity: Quantity (unit/pieces)
    germinalPackages: Number of packages
    identificationDetails: Identification details
    identificationMissing: Enter a minimum of 1 identifier
  goodsWeightAndTemperature:
    title: Commodity details
    grossWeight: Total gross weight
    grossWeightValue: '{grossWeight} kg'
    temperature: Temperature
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
    arrivalDate: Arrival date at destination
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
    missing: Upload a valid health certificate
  addresses:
    title: Consignment addresses
    error: Complete consignment addresses
    permanentAddress:
      title: Permanent address
      address: Address
      animal: '{name} {number}'
---

# Review your notification
