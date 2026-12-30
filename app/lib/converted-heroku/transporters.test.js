import { describe, expect, it } from 'vitest'
import {
  snapshotCommercialTransporter,
  transporterTypeFlowList,
  transporterTypeFlowSession
} from '../../../test-support/converted-journey-context'

const { readHerokuOnlyData } = require('./heroku-only-data')
const realData = require('./real-data')
const {
  changeTransporter,
  chooseTransporter,
  deleteTransporter,
  listedTransporters,
  manageableTransporter
} = require('./transporters')

const northernIreland = readHerokuOnlyData('transporters-northern-ireland')
const greatBritain = readHerokuOnlyData('transporters-great-britain')
const contactDetails = readHerokuOnlyData('transporter-contact-details')
const snapshot = realData.transporters()

const addedCommercial = {
  id: 'added-transporter-1',
  name: 'Added Haulage',
  type: 'Commercial',
  status: 'New'
}

const idsOf = (transporters) => transporters.map(({ id }) => id)

describe('the transporters of the transporter type flow', () => {
  it('lists the added, then the Northern Ireland, then the Great Britain, then the snapshot transporters', () => {
    const data = transporterTypeFlowSession({
      addedTransporters: [addedCommercial]
    })

    expect(idsOf(transporterTypeFlowList(data))).toEqual([
      addedCommercial.id,
      ...idsOf(northernIreland),
      ...idsOf(greatBritain.transporters),
      ...idsOf(snapshot)
    ])
  })

  it('gives a snapshot transporter the contact details named for its id', () => {
    const listed = transporterTypeFlowList(transporterTypeFlowSession()).find(
      ({ id }) => id === 'aberdeen-livestock'
    )

    expect(listed).toMatchObject({
      name: contactDetails['aberdeen-livestock'].name,
      contactLines: {
        phone: contactDetails['aberdeen-livestock'].telephone,
        email: contactDetails['aberdeen-livestock'].email
      }
    })
  })

  it("applies the session's change and leaves out its deletions", () => {
    const [changed, deleted] = northernIreland
    const data = transporterTypeFlowSession()
    changeTransporter(data, changed.id, { name: 'Changed Haulage' })
    deleteTransporter(data, deleted.id)

    const listed = transporterTypeFlowList(data)

    expect(listed.find(({ id }) => id === changed.id).name).toBe(
      'Changed Haulage'
    )
    expect(idsOf(listed)).not.toContain(deleted.id)
  })

  it('gives a Northern Ireland and an added commercial transporter the northernIreland approver key, and a Great Britain and a snapshot commercial one the greatBritain key', () => {
    const listed = transporterTypeFlowList(
      transporterTypeFlowSession({ addedTransporters: [addedCommercial] })
    )
    const approverKeyOf = (transporterId) =>
      listed.find(({ id }) => id === transporterId).approverKey

    expect(approverKeyOf(northernIreland[0].id)).toBe('northernIreland')
    expect(approverKeyOf(addedCommercial.id)).toBe('northernIreland')
    expect(approverKeyOf(greatBritain.transporters[0].id)).toBe('greatBritain')
    expect(approverKeyOf(snapshotCommercialTransporter().id)).toBe(
      'greatBritain'
    )
  })

  it('lets a Northern Ireland, an added commercial and a private transporter be managed, and not a Great Britain or a snapshot commercial one', () => {
    const data = transporterTypeFlowSession({
      addedTransporters: [addedCommercial]
    })
    const snapshotPrivate = snapshot.find(({ type }) => type === 'Private')
    const isManageable = (transporterId) =>
      Boolean(manageableTransporter(data, transporterId))

    expect(isManageable(northernIreland[0].id)).toBe(true)
    expect(isManageable(addedCommercial.id)).toBe(true)
    expect(isManageable(snapshotPrivate.id)).toBe(true)
    expect(isManageable(greatBritain.transporters[0].id)).toBe(false)
    expect(isManageable(snapshotCommercialTransporter().id)).toBe(false)
  })

  it('treats a new commercial transporter with no approver that the visitor did not add as a Great Britain one that may not be managed', () => {
    const unapproved = snapshotCommercialTransporter()
    const data = transporterTypeFlowSession()
    changeTransporter(data, unapproved.id, { status: 'New' })

    const listed = transporterTypeFlowList(data).find(
      ({ id }) => id === unapproved.id
    )

    expect(listed).toMatchObject({
      status: 'New',
      approverKey: 'greatBritain',
      manageable: false
    })
    expect(listed).not.toHaveProperty('approvedBy')
    expect(manageableTransporter(data, unapproved.id)).toBeUndefined()
  })

  it('keeps the chosen transporter in step with its change, and clears it when it is deleted', () => {
    const [transporter] = northernIreland
    const data = transporterTypeFlowSession({ chosen: transporter })

    changeTransporter(data, transporter.id, { name: 'Changed Haulage' })
    const chosenName = data.transporter.name
    const wasChosen = deleteTransporter(data, transporter.id)

    expect(chosenName).toBe('Changed Haulage')
    expect(wasChosen).toBe(true)
    expect(data.transporterId).toBeNull()
    expect(data.transporter).toBeNull()
  })
})

describe('the transporters without the transporter type flow', () => {
  it('lists the added then the snapshot transporters, with no change or deletion applied', () => {
    const [transporter] = snapshot
    const data = {
      addedTransporters: [addedCommercial],
      transporterEdits: { [transporter.id]: { name: 'Changed Haulage' } },
      deletedTransporterIds: [snapshot[1].id]
    }

    const listed = listedTransporters(data)

    expect(idsOf(listed)).toEqual([addedCommercial.id, ...idsOf(snapshot)])
    expect(listed[1].name).toBe(transporter.name)
  })

  it('gives each transporter the details address viewAddressOf gives, and none without it', () => {
    const viewAddressOf = (transporterId) => `/view/${transporterId}`

    const [withView] = listedTransporters({}, { viewAddressOf })
    const [withoutView] = listedTransporters({})

    expect(withView.viewHref).toBe(`/view/${withView.id}`)
    expect(withoutView).not.toHaveProperty('viewHref')
  })

  it('does not choose a transporter listed only in the flow', () => {
    expect(chooseTransporter({}, northernIreland[0].id)).toBe(false)
  })
})
