---
type: custom
text:
  caption: Dashboard
  messages: Messages
  messageCount: '12'
  unreadMessages: unread messages
  createNew: Create new
  useTemplate: Use template
  viewDashboard: View dashboard
  cards:
    actionNeeded:
      title: Action needed
      description: Tasks requiring your attention
      link: View tasks
    statusUpdates:
      title: Status updates
      description: Changes in the past 24 hours
      link: View updates
    inspectionRequired:
      title: Inspection required
      description: Consignments due at the BCP
      link: View requirements
  sections:
    - id: live-animals
      heading: Live animals
      actionNeeded: 4
      statusChange: 8
    - id: germinal-products
      heading: Germinal products
      muted: true
      actionNeeded: 2
      statusChange: 1
    - id: plants
      heading: Plants, plant products or other objects
      actionNeeded: 4
      statusChange: 4
      inspectionRequired: 6
---

# Import notification service
