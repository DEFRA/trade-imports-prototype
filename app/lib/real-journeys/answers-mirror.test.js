import { describe, it, expect } from 'vitest'
import { mirrorAcceptedAnswers } from './answers-mirror'

describe('#mirrorAcceptedAnswers', () => {
  it('keeps every answer by field name and leaves out the crumb, the concurrency token and the pressed button', () => {
    const entry = { answers: {}, mirror: {} }

    mirrorAcceptedAnswers({
      entry,
      body: {
        crumb: 'c1',
        concurrencyToken: 't1',
        action: 'continue',
        arrivalStatus: 'already-arrived',
        plantTypes: ['a', 'b']
      }
    })

    expect(entry.mirror).toEqual({
      arrivalStatus: 'already-arrived',
      plantTypes: ['a', 'b']
    })
  })

  it('adds the answers of a second page to the same entry and keeps the latest value of a field posted twice', () => {
    const entry = { answers: {}, mirror: {} }

    mirrorAcceptedAnswers({ entry, body: { first: '1', shared: 'old' } })
    mirrorAcceptedAnswers({ entry, body: { second: '2', shared: 'new' } })

    expect(entry.mirror).toEqual({ first: '1', second: '2', shared: 'new' })
  })

  it('copies only the named answers when given names', () => {
    const entry = { answers: {}, mirror: {} }

    mirrorAcceptedAnswers({
      entry,
      body: { real: 'yes', kitOnly: 'no' },
      names: ['real']
    })

    expect(entry.mirror).toEqual({ real: 'yes' })
  })

  it('leaves out a submit control the page form names, whatever it is called', () => {
    const entry = { answers: {}, mirror: {} }

    mirrorAcceptedAnswers({
      entry,
      body: { save: 'draft', arrivalStatus: 'already-arrived' },
      submitControlNames: ['save']
    })

    expect(entry.mirror).toEqual({ arrivalStatus: 'already-arrived' })
  })

  it('starts the mirror of an entry that has none', () => {
    const entry = { answers: {} }

    mirrorAcceptedAnswers({ entry, body: { real: 'yes' } })

    expect(entry.mirror).toEqual({ real: 'yes' })
  })
})
