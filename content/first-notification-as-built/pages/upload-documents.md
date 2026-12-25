---
type: custom
title: Upload documents
text:
  errorPrefix: 'Error:'
  caption: Documents
  intro: You must attach an ITAHC if this consignment requires one. If you do not have it now, you can add it later. All documents should be uploaded before the consignment arrives at the UK port. Documents must be in English and you must upload all pages.
  otherDocuments:
    intro: 'Other documents you may need to attach include:'
    items:
      - import licences or authorisations
      - commercial documents or invoices
  details:
    summary: Check which additional documents you must upload
    consignment: Consignment
    documentsNeeded: Documents needed
    rows:
      - consignment: Animals that do not need a health certificate
        documents: Exporter's declaration that they are fit to travel
      - consignment: Livestock transiting bluetongue restricted territories
        documents: Bluetongue declaration GBHC172
      - consignment: Rodents imported for research purposes
        documents: RM39 licence and supplementary health certificate
    linkText: Check the documents you need
    linkAddress: https://www.gov.uk/guidance/import-of-products-animals-food-and-feed-system
    linkAfter: on GOV.UK (opens in a new tab).
  fileUpload: File upload
  documentReference:
    label: Document reference
  documentTypes:
    label: Document type
    selectOne: Select one
    options:
      - value: itahc
        text: Intra Trade Animal Health Certificate (ITAHC)
      - value: veterinary-health-certificate
        text: Veterinary health certificate
      - value: air-waybill
        text: Air waybill
      - value: import-permit
        text: Import permit
      - value: letter-of-authority-directive-2008-61-ec
        text: Letter of authority (Directive 2008/61/EC)
      - value: commercial-invoice
        text: Commercial invoice
      - value: sea-waybill
        text: Sea waybill
      - value: rail-waybill
        text: Rail waybill
      - value: bill-of-lading
        text: Bill of lading
      - value: catch-certificate
        text: Catch certificate
      - value: laboratory-sampling-results-for-aflatoxin-reg-2019-1793
        text: Laboratory sampling results for aflatoxin (Reg 2019/1793)
      - value: journey-log
        text: Journey log
      - value: other
        text: Other
  dateOfIssue:
    label: Date of issue
    hint: For example, 27/3/2026
  attachment:
    label: Attachment
    requirementsIntro: 'Your file must be:'
    requirements:
      - files that are smaller than 50MB
      - PDF, DOC, DOCX, JPEG, JPG, PNG, XLS or XLSX
      - up to a maximum of {limit} files
      - ZIP files are not allowed for security reasons
    chooseFile: Choose file
    dropText: or drop file
    noFileChosen: No file chosen
  saveAndAddAnother: Save and add another
  table:
    reference: Document reference
    type: Document type
    dateOfIssue: Date of issue
    status: Status
    action: Action
    virusCheckStatusFor: 'Virus check status for {reference}'
    remove: Remove
  status:
    uploading: Scanning for virus
    passed: Check completed
  errors:
    limit: 'You can upload a maximum of {limit} files'
    reference: Enter a document reference
    type: Select a document type
    dateMissing: Enter a date of issue
    dateInvalid: Enter a real date
    attachment: Upload a document
  continue: Save and continue
  saveAndReturn: Save and return to overview
  cancelAndReturn: Cancel and return to overview
  buildDifferences: []
---

# Upload documents
