---
type: add-another
question: Do you need to add another transporter?
summary: '{{ item.name }}, registration {{ item.registration }}'
options:
  - label: Yes
    value: 'yes'
  - label: No
    value: 'no'
text:
  change: Change
  remove: Remove
errors:
  required: Select yes if you need to add another transporter
  tooFew: Add at least one transporter
---

# Your transporters
