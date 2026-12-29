---
type: custom
title: Add address details
text:
  caption: Add new address
  headings:
    add: Add address and contact details
    change: Edit address and contact details
  manualFields:
    addressHeading: Address
    nameOrOrganisation: Name or organisation
    addressLine1: Address line 1
    addressLine2: Address line 2 (optional)
    townOrCity: Town or city
    county: County (optional)
    postcode: Postcode or Zip code
    country: Country
    contactDetailsHeading: Contact details
    email: Email address
    phone: Phone number
    phoneHint: For international numbers include the country code
  errors:
    nameOrOrganisation: Enter a name or organisation name
    addressLine1: Enter address line 1
    townOrCity: Enter a town or city
    postcode: Enter a postcode or Zip code
    country: Select a country
    email: Enter an email address
    phone: Enter a phone number
    addressUses: Select where this address can be used
  uses:
    legend: What can this address be used for?
    legendFound: Address type
    hint: Select where this address can be used
    options:
      place-of-origin: Place of origin
      consignor: Consignor
      place-of-destination: Place of destination
      consignee: Consignee
      importer: Importer
  sectionAdd:
    uses:
      legend: What else should this address be used for?
      hint: This address is being added as a {use} address. Select any other roles or addresses this address should be used for.
      options:
        place-of-origin: Place of origin
        consignor: Consignor
        place-of-destination: Place of destination
        consignee: Consignee
        importer: Importer
    save:
      select: Save and select
      return: Save and return to address page
    cancel: Cancel and return to hub
  save:
    add: Save and continue
    change: Save changes
  cancel:
    addressBook: Cancel and return to address book
    change: Cancel
  buildDifferencesOpenedFrom:
    section:
      - what: Caption and heading
        built: “Add new address” above “Add address and contact details”.
        designed: “Add address details”, with no caption.
      - what: Name field
        built: “Name or organisation”
        designed: “Name or organisation name”
      - what: Finding the address
        built: All the address fields are shown straight away.
        designed: A search for the address first, with the option to enter it manually.
      - what: Other uses for the address
        built: Asks “What else should this address be used for?”. Only the place of origin options are confirmed from the build; the others are assumed.
        designed: Not asked.
      - what: Buttons
        built: “Save and select”, “Save and return to address page” and a “Cancel and return to hub” link.
        designed: “Save and continue” and “Cancel and return to dashboard”.
    addressBook:
      - what: Caption and heading
        built: “Add new address” above “Add address and contact details”.
        designed: “Add address details”, with no caption.
      - what: Name field
        built: “Name or organisation”
        designed: “Name or organisation name”
      - what: Finding the address
        built: All the address fields are shown straight away.
        designed: A search for the address first, with the option to enter it manually.
      - what: What the address is for
        built: Checkboxes at the end of the page. The heading is “What can this address be used for?” for origin and consignor addresses, and “Address type” for destination, consignee and importer addresses.
        designed: Chosen on the page before, one kind of address at a time.
      - what: Buttons
        built: “Save and continue” and a “Cancel and return to address book” link.
        designed: “Save and continue” and a “Cancel and return to address book” button.
---

# Add address details
