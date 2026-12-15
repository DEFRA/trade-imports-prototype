---
type: radios
options:
  - label: Sale on the commercial market
    value: commercial
  - label: Another reason
    value: other
    reveal:
      - name: other-reason
        sessionKey: otherReason
        label: Say what the reason is
        width: 20
        errors:
          required: Enter the reason for importing
errors:
  required: Select why you are importing
---

# Why are you importing the consignment?
