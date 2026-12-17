import { describe, expect, it } from 'vitest'

const {
  OVERVIEW_ADDRESS,
  isSaveAndReturn,
  returnToOverview
} = require('./save-and-return')

describe('save and return to overview', () => {
  it('redirects to the overview when the overview button was pressed', () => {
    expect(returnToOverview({ body: { action: 'hub' } })).toEqual({
      redirect: OVERVIEW_ADDRESS
    })
  })

  it('does not redirect on save and continue', () => {
    expect(returnToOverview({ body: { action: 'continue' } })).toBeUndefined()
  })

  it('tells a save and return post from a continue post', () => {
    expect(isSaveAndReturn({ body: { action: 'hub' } })).toBe(true)
    expect(isSaveAndReturn({ body: { action: 'continue' } })).toBe(false)
  })
})
