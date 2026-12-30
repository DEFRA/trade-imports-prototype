---
type: checkboxes
hint: Select all that apply.
options:
  - label: Health certificate
    value: health
  - label: Another document
    value: other
    reveal:
      - name: document-other
        sessionKey: documentOther
        label: Name the document
        width: 20
        errors:
          required: Enter the name of the document
errors:
  required: Select the documents you hold
---

# Which documents do you hold?
