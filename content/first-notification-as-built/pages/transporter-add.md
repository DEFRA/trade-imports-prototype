---
type: custom
title: Choose a transporter type
text:
  caption: Add a new transporter
  warning: Check the transporter list before adding new transporters to avoid duplicates.
  legend: Choose a transporter type
  options:
    - value: private
      text: Private transporter
    - value: commercial
      text: Commercial
      hint: This can only be a commercial transporter from Northern Ireland.
  errors:
    transporterType: Select a transporter type
  continue: Continue
  buildDifferences:
    - what: Warning text
      built: “Check the transporter list before adding new transporters to avoid duplicates.”
      designed: “Before you add this transporter, please ensure you have already searched for it first.”
---

# Choose a transporter type
