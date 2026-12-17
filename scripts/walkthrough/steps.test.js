import { describe, expect, it } from 'vitest'

const {
  PAGE_CAP,
  PageCapReached,
  WalkFailure,
  captureName,
  countPage,
  parseCaptureName,
  runWalk
} = require('./steps')

describe('the name of a capture', () => {
  it('reads back the side, number, kind and path it was written with', () => {
    const capture = {
      side: 'converted',
      number: '03',
      kind: 'picture',
      pathname: '/address/select page'
    }

    expect(parseCaptureName(captureName(capture))).toEqual(capture)
  })

  it('reads no capture from a name that is not one', () => {
    expect(parseCaptureName('03 Address')).toBeNull()
  })
})

const newWalk = () => ({
  count: 0,
  testInfo: { annotations: [] },
  health: { where: 'the start', problems: ['Page one: a script failed'] }
})

describe('the page cap', () => {
  it('lets a walk reach every page up to the cap', () => {
    const walk = newWalk()

    for (let page = 1; page <= PAGE_CAP; page += 1) {
      countPage(walk, `Page ${page}`)
    }

    expect(walk.count).toBe(PAGE_CAP)
  })

  it('stops a walk at the first page past the cap, naming that page', () => {
    const walk = { ...newWalk(), count: PAGE_CAP }

    expect(() => countPage(walk, 'Page after the cap')).toThrow(
      new PageCapReached('Page after the cap')
    )
  })
})

describe('running a walk', () => {
  it('records a capped walk as walked, with the page it stopped at and the cap, and does not fail', async () => {
    const walk = newWalk()

    await runWalk(walk, async () => {
      throw new PageCapReached('Page after the cap')
    })

    expect(walk.testInfo.annotations).toContainEqual({
      type: 'Walked, capped',
      description: `Page after the cap | ${PAGE_CAP}`
    })
  })

  it('records a refused page and fails the story', async () => {
    const walk = newWalk()

    await expect(
      runWalk(walk, async () => {
        throw new WalkFailure('refused', 'Years juggling: Enter a number')
      })
    ).rejects.toThrow('refused: Years juggling: Enter a number')

    expect(walk.testInfo.annotations).toContainEqual({
      type: 'Failed',
      description: 'refused | Years juggling: Enter a number'
    })
  })

  it('records a page that did not appear in time as unreachable and fails the story', async () => {
    const walk = newWalk()

    await expect(
      runWalk(walk, async () => {
        const timeout = new Error('waiting for the page')
        timeout.name = 'TimeoutError'
        throw timeout
      })
    ).rejects.toThrow('unreachable')

    expect(walk.testInfo.annotations).toContainEqual({
      type: 'Failed',
      description: 'unreachable | the start: a page did not appear in time'
    })
  })

  it('notes what went wrong on the way without failing the story', async () => {
    const walk = newWalk()

    await runWalk(walk, async () => {})

    expect(walk.testInfo.annotations).toEqual([
      { type: 'Pages reached', description: '0' },
      { type: 'Noted', description: 'Page one: a script failed' }
    ])
  })

  it('lets an error that is not the walk’s own through', async () => {
    await expect(
      runWalk(newWalk(), async () => {
        throw new Error('something else')
      })
    ).rejects.toThrow('something else')
  })
})
