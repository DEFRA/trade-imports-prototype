const fs = require('fs')
const { expect, test } = require('@playwright/test')

const PAGE_CAP = 60
const HTTP_ERROR = 400
const PICTURE_QUALITY = 70
const NAVIGATION_WAIT_MS = 15 * 1000
const HIDE_OVERLAY_STYLE = '[data-walkthrough-overlay]{display:none!important}'
const START_HEADING = 'the start'
const SIDES = ['lifted', 'converted']
const CAPTURE_NAME = new RegExp(
  `^(${SIDES.join('|')}) (\\d+) (picture|text) (.+)$`
)

const captureName = ({ side, number, kind, pathname }) =>
  `${side} ${number} ${kind} ${pathname}`

const parseCaptureName = (name) => {
  const match = CAPTURE_NAME.exec(name)
  if (!match) {
    return null
  }
  const [, side, number, kind, pathname] = match
  return { side, number, kind, pathname }
}

const collapsedText = (text) => text.replace(/\s+/g, ' ').trim()

class WalkFailure extends Error {
  constructor(kind, detail) {
    super(`${kind}: ${detail}`)
    this.kind = kind
    this.detail = detail
  }
}

class PageCapReached extends Error {
  constructor(heading) {
    super(`Reached the page cap of ${PAGE_CAP} at ${heading}`)
    this.heading = heading
  }
}

const watchHealth = (page) => {
  const health = {
    where: START_HEADING,
    problems: [],
    documentFailure: null,
    refusal: null
  }
  const note = (text) => health.problems.push(`${health.where}: ${text}`)
  page.on('console', (message) => {
    if (
      message.type() === 'error' &&
      !message.text().startsWith('Failed to load resource')
    ) {
      note(message.text())
    }
  })
  page.on('pageerror', (error) => note(error.message))
  page.on('response', (response) => {
    const request = response.request()
    const failed = response.status() >= HTTP_ERROR
    const pathname = new URL(response.url()).pathname
    if (!failed || request.resourceType() === 'fetch') {
      return
    }
    if (request.resourceType() !== 'document') {
      note(`${pathname} answered ${response.status()}`)
    } else if (request.method() === 'GET') {
      health.documentFailure = `${pathname} answered ${response.status()}`
    } else {
      health.refusal = `${pathname} refused the answers with ${response.status()}`
    }
  })
  return health
}

const createWalk = ({ page, testInfo, pace, side = null }) => ({
  page,
  testInfo,
  pace,
  side,
  health: watchHealth(page),
  count: 0
})

const annotate = ({ testInfo, side }, type, description) =>
  testInfo.annotations.push({
    type: side ? `${side} ${type}` : type,
    description
  })

const headingOf = async (page) => {
  const heading = page.locator('h1, .govuk-panel__title').first()
  if ((await heading.count()) === 0) {
    return null
  }
  return collapsedText(await heading.innerText())
}

const picture = async (walk, fileName, name) => {
  const file = walk.testInfo.outputPath(`${fileName}.jpg`)
  await walk.page.screenshot({
    path: file,
    fullPage: true,
    type: 'jpeg',
    quality: PICTURE_QUALITY,
    style: HIDE_OVERLAY_STYLE
  })
  await walk.testInfo.attach(name, { path: file, contentType: 'image/jpeg' })
}

const mainTextOf = async (page) => {
  const main = page.locator('#main-content')
  if ((await main.count()) === 0) {
    return ''
  }
  return collapsedText(await main.innerText())
}

const sideCapture = async (walk, number) => {
  const { side, page, testInfo } = walk
  const pathname = new URL(page.url()).pathname
  const pictureFile = testInfo.outputPath(`${side}-${number}-page.png`)
  await page.screenshot({
    path: pictureFile,
    fullPage: true,
    type: 'png',
    style: HIDE_OVERLAY_STYLE
  })
  await testInfo.attach(
    captureName({ side, number, kind: 'picture', pathname }),
    {
      path: pictureFile,
      contentType: 'image/png'
    }
  )
  const textFile = testInfo.outputPath(`${side}-${number}-text.txt`)
  fs.writeFileSync(textFile, await mainTextOf(page))
  await testInfo.attach(captureName({ side, number, kind: 'text', pathname }), {
    path: textFile,
    contentType: 'text/plain'
  })
}

const capture = async (walk, number, heading) => {
  if (walk.side) {
    await sideCapture(walk, number)
  } else {
    await picture(walk, `${number}-page`, `${number} ${heading}`)
  }
}

const countPage = (walk, heading) => {
  walk.count += 1
  if (walk.count > PAGE_CAP) {
    throw new PageCapReached(heading)
  }
}

const pageStep = async (
  walk,
  { suffix = '', role = 'page', action = async () => {} } = {}
) => {
  const { page } = walk
  const heading = (await headingOf(page)) ?? new URL(page.url()).pathname
  countPage(walk, heading)
  annotate(walk, 'Page reached', new URL(page.url()).pathname)
  const number = String(walk.count).padStart(2, '0')
  walk.health.where = heading
  await test.step(`${walk.count}. ${heading}${suffix}`, async () => {
    await walk.pace.settle()
    await walk.pace.linger(role)
    await capture(walk, number, heading)
    await expect
      .soft(page.locator('#main-content'), `${heading} has its main content`)
      .toBeVisible()
    await action()
  })
}

const failIfUnreachable = (walk) => {
  if (walk.health.documentFailure) {
    const detail = walk.health.documentFailure
    walk.health.documentFailure = null
    throw new WalkFailure('unreachable', detail)
  }
}

const goTo = async (walk, address) => {
  walk.health.documentFailure = null
  const response = await walk.page.goto(address)
  if (!response) {
    throw new WalkFailure('unreachable', `${address} gave no answer`)
  }
  if (response.status() >= HTTP_ERROR) {
    throw new WalkFailure(
      'unreachable',
      `${new URL(response.url()).pathname} answered ${response.status()}`
    )
  }
}

const errorSummaryOf = async (page) => {
  const summary = page.locator('.govuk-error-summary').first()
  if ((await summary.count()) === 0) {
    return null
  }
  return collapsedText(await summary.innerText())
}

const press = async (walk, button) => {
  const { page } = walk
  const from = page.url()
  walk.health.refusal = null
  await walk.pace.beforePress(button)
  const navigated = page
    .waitForEvent('framenavigated', {
      predicate: (frame) => frame === page.mainFrame(),
      timeout: NAVIGATION_WAIT_MS
    })
    .catch((error) => {
      if (error.name !== 'TimeoutError') {
        throw error
      }
    })
  await button.click()
  await navigated
  await page.waitForLoadState('load')
  failIfUnreachable(walk)
  const errors = await errorSummaryOf(page)
  if (walk.health.refusal || (page.url() === from && errors)) {
    throw new WalkFailure(
      'refused',
      `${walk.health.where}: ${walk.health.refusal ?? errors}`
    )
  }
  if (page.url() === from) {
    throw new WalkFailure(
      'refused',
      `${walk.health.where}: the page did not move on`
    )
  }
}

const annotateHealth = (walk) => {
  for (const problem of walk.health.problems) {
    annotate(walk, 'Noted', problem)
  }
}

const runWalk = async (walk, body) => {
  try {
    await body()
  } catch (error) {
    if (error instanceof PageCapReached) {
      annotate(walk, 'Walked, capped', `${error.heading} | ${PAGE_CAP}`)
    } else if (error instanceof WalkFailure) {
      annotate(walk, 'Failed', `${error.kind} | ${error.detail}`)
      throw error
    } else if (error?.name === 'TimeoutError') {
      const failure = new WalkFailure(
        'unreachable',
        `${walk.health.where}: a page did not appear in time`
      )
      annotate(walk, 'Failed', `${failure.kind} | ${failure.detail}`)
      throw failure
    } else {
      throw error
    }
  } finally {
    annotate(walk, 'Pages reached', String(walk.count))
    annotateHealth(walk)
  }
}

const failUnreadable = (walk, reason) => {
  annotate(walk, 'Failed', `unreadable | ${reason}`)
  throw new WalkFailure('unreadable', reason)
}

module.exports = {
  PAGE_CAP,
  SIDES,
  captureName,
  parseCaptureName,
  WalkFailure,
  PageCapReached,
  createWalk,
  annotate,
  headingOf,
  countPage,
  pageStep,
  goTo,
  press,
  runWalk,
  failUnreadable
}
