/* global document, sessionStorage, window */
const { setTimeout: sleep } = require('node:timers/promises')
const { keyDelayFor, readingTimeMs } = require('./pace')

const isPageMoved = (error) => {
  const pageMovedMessages = [
    /Execution context was destroyed/,
    /Target page, context or browser has been closed/,
    /Frame was detached/i
  ]
  return (
    error?.name === 'TimeoutError' ||
    pageMovedMessages.some((pattern) => pattern.test(error?.message ?? ''))
  )
}

const valueUnlessPageMoved = async (pending, fallback) => {
  try {
    return await pending
  } catch (error) {
    if (isPageMoved(error)) {
      return fallback
    }
    throw error
  }
}

const overlayScript = () => {
  if (window.__walkthroughOverlay) {
    return
  }

  const storageKey = 'walkthroughCursorPosition'
  const cursor = document.createElement('div')
  cursor.setAttribute('data-walkthrough-overlay', 'cursor')
  cursor.setAttribute('aria-hidden', 'true')
  Object.assign(cursor.style, {
    position: 'fixed',
    zIndex: '2147483647',
    pointerEvents: 'none',
    width: '22px',
    height: '22px',
    borderRadius: '50%',
    background: '#0b0c0c',
    border: '2px solid #ffffff',
    boxShadow: '0 0 0 1px rgba(0, 0, 0, 0.4)',
    transform: 'translate(-50%, -50%)',
    transition: 'transform 80ms ease-out',
    left: '-100px',
    top: '-100px'
  })

  const ring = document.createElement('div')
  ring.setAttribute('data-walkthrough-overlay', 'highlight')
  ring.setAttribute('aria-hidden', 'true')
  Object.assign(ring.style, {
    position: 'fixed',
    zIndex: '2147483646',
    pointerEvents: 'none',
    boxSizing: 'border-box',
    border: '3px solid #ffdd00',
    borderRadius: '4px',
    display: 'none'
  })

  const mount = () => document.body.append(cursor, ring)
  if (document.body) {
    mount()
  } else {
    document.addEventListener('DOMContentLoaded', mount, { once: true })
  }

  const place = (x, y) => {
    cursor.style.left = `${x}px`
    cursor.style.top = `${y}px`
  }

  const OFF_SCREEN = -100
  let storageAvailable = true
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null')
    if (saved) {
      place(saved.x, saved.y)
    }
  } catch {
    storageAvailable = false
    place(OFF_SCREEN, OFF_SCREEN)
  }

  document.addEventListener(
    'mousemove',
    (event) => {
      place(event.clientX, event.clientY)
      if (storageAvailable) {
        sessionStorage.setItem(
          storageKey,
          JSON.stringify({ x: event.clientX, y: event.clientY })
        )
      }
    },
    true
  )

  document.addEventListener(
    'mousedown',
    () => {
      cursor.style.transform = 'translate(-50%, -50%) scale(0.7)'
      setTimeout(() => {
        cursor.style.transform = 'translate(-50%, -50%) scale(1)'
      }, 120)
    },
    true
  )

  window.__walkthroughOverlay = {
    highlight(rect) {
      if (!rect) {
        ring.style.display = 'none'
        return
      }
      const pad = 4
      Object.assign(ring.style, {
        display: 'block',
        left: `${rect.x - pad}px`,
        top: `${rect.y - pad}px`,
        width: `${rect.width + pad * 2}px`,
        height: `${rect.height + pad * 2}px`
      })
    }
  }
}

const installCursor = (context) => context.addInitScript(overlayScript)

const wordsShown = async (page) => {
  try {
    const text = await page.locator('#main-content').first().innerText()
    return text.split(/\s+/).filter((word) => word !== '').length
  } catch (error) {
    if (isPageMoved(error)) {
      return 0
    }
    throw error
  }
}

const highlight = async (page, locator, settings) => {
  const box = await locator.boundingBox()
  if (!box) {
    return
  }
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {
    steps: settings.cursorSteps
  })
  await valueUnlessPageMoved(
    page.evaluate((rect) => window.__walkthroughOverlay?.highlight(rect), box),
    undefined
  )
  await sleep(settings.highlightMs)
}

const createPace = (page, settings) => {
  const settle = () =>
    valueUnlessPageMoved(page.waitForLoadState('load'), undefined)

  const linger = async (role = 'page') => {
    const words = await wordsShown(page)
    await sleep(readingTimeMs(words, settings, role))
  }

  const approach = async (locator) => {
    await valueUnlessPageMoved(
      locator.evaluate((element) =>
        element.scrollIntoView({ block: 'center', behavior: 'smooth' })
      ),
      undefined
    )
    await sleep(settings.scrollSettleMs)
    await highlight(page, locator, settings)
  }

  const type = async (locator, value) => {
    await approach(locator)
    await locator.click()
    await locator.fill('')
    await locator.pressSequentially(String(value), {
      delay: keyDelayFor(value, settings)
    })
    await sleep(settings.afterChoiceMs)
  }

  const choose = async (locator, { click = false } = {}) => {
    await approach(locator)
    await (click ? locator.click() : locator.check())
    await sleep(settings.afterChoiceMs)
  }

  const beforePress = async (button) => {
    await approach(button)
    await sleep(settings.beforePressMs)
  }

  return { settle, linger, approach, type, choose, beforePress }
}

module.exports = { installCursor, createPace }
