---
type: check-answers
rows:
  - key: Arrival date
    value: '{{ arrivalDate | date }}'
    change: arrival-date
    changeHidden: the arrival date
  - key: Collection date
    value: '{{ collectionDate | date }}'
    change: collection-date
    changeHidden: the collection date
  - key: Reason for importing
    value: '{{ importReason }}'
    change: import-reason
    changeHidden: the reason for importing
  - key: Other reason
    value: '{{ otherReason }}'
    when: { key: otherReason, isSet: true }
    change: import-reason
    changeHidden: the other reason
  - key: Documents
    value: '{{ documents | list }}'
    change: documents
    changeHidden: the documents you hold
  - key: Other document
    value: '{{ documentOther }}'
    when: { key: documentOther, isSet: true }
    change: documents
    changeHidden: the other document
  - key: Transporters
    value: '{{ transporters.length | plural "transporter" }}'
    change: transporters
    changeHidden: the transporters
actions:
  - text: Accept and send
    kind: submit
---

# Check your answers

:::each transporter in transporters

- {{ transporter.name }}, registration {{ transporter.registration }}

:::
