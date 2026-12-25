import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { load } from 'cheerio'

import { trackTempDirs } from '../../test-support/content-folder'
import { cleanUp } from '../../test-support/clean-up'
import { quietInfoLog } from '../../test-support/converted-journey-context'
import { recordWarnings, startToolsApp } from '../../test-support/tools-app'
import { createConversionCheckRouter } from './conversion-check'

const { picturePng } = require('../../test-support/comparison-captures')
const { readConversionRecord } = require('../lib/heroku/conversion-check')

const { tempDir, removeAll } = trackTempDirs()
const servers = []

afterEach(() => {
  vi.restoreAllMocks()
  cleanUp({ removeAll, servers })
})

const failedPage = (overrides = {}) => ({
  pairId: 'notification',
  walk: 'Standard walk',
  postcode: null,
  step: 3,
  pageId: 'standard-walk-step-3',
  liftedPath: '/lifted/address',
  convertedPath: '/converted/address',
  outcome: 'failed',
  reason: 'text',
  liftedText: 'Address',
  convertedText: 'Your address',
  difference: 0.02,
  pictures: {
    lifted: 'standard-walk-step-3-lifted.png',
    converted: 'standard-walk-step-3-converted.png',
    difference: 'standard-walk-step-3-difference.png'
  },
  ...overrides
})

const writeRun = ({ resultDir, pages, sideFailures }) => {
  const folder = path.join(resultDir, 'notification')
  fs.mkdirSync(folder, { recursive: true })
  for (const page of pages.filter(({ pictures }) => pictures)) {
    Object.values(page.pictures).forEach((fileName) =>
      fs.writeFileSync(path.join(folder, fileName), picturePng())
    )
  }
  fs.writeFileSync(
    path.join(resultDir, 'result.json'),
    JSON.stringify({
      ranAt: '2026-12-17T09:00:00.000Z',
      pages,
      sideFailures
    })
  )
}

const startWall = async ({
  pages = [],
  sideFailures = [],
  decisions = [],
  isOffered
} = {}) => {
  const resultDir = tempDir('result')
  const recordFile = path.join(tempDir('record'), 'conversion-check.json')
  fs.writeFileSync(recordFile, JSON.stringify({ pairs: [], decisions }))
  if (pages.length > 0 || sideFailures.length > 0) {
    writeRun({ resultDir, pages, sideFailures })
  }
  const origin = await startToolsApp({
    router: createConversionCheckRouter({ isOffered, recordFile, resultDir }),
    layoutDir: tempDir('layout'),
    servers
  })
  return { origin, recordFile }
}

const wallOf = async (origin) =>
  load(await (await fetch(`${origin}/tools/conversion-check`)).text())

const decide = (origin, fields) =>
  fetch(`${origin}/tools/conversion-check/decisions`, {
    method: 'POST',
    redirect: 'manual',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields)
  })

describe('the side-by-side wall', () => {
  it('lists a failing page waiting for a decision with its three pictures and both texts', async () => {
    const { origin } = await startWall({ pages: [failedPage()] })

    const $ = await wallOf(origin)

    const waiting = $('#undecided')
    expect(waiting.find('h3').text()).toBe(
      'notification: Standard walk, step 3'
    )
    expect(
      waiting
        .find('img')
        .map((_, image) => $(image).attr('src'))
        .get()
    ).toEqual([
      '/tools/conversion-check/pictures/notification/standard-walk-step-3-lifted.png',
      '/tools/conversion-check/pictures/notification/standard-walk-step-3-converted.png',
      '/tools/conversion-check/pictures/notification/standard-walk-step-3-difference.png'
    ])
    expect(waiting.find('.check-text-lifted').text()).toBe('Address')
    expect(waiting.find('.check-text-converted').text()).toBe('Your address')
    expect(
      waiting
        .find('button')
        .map((_, b) => $(b).text().trim())
        .get()
    ).toEqual(['Accept', 'Send back'])
  })

  it('lists each side that did not reach a page with its pair, walk, postcode, side and detail', async () => {
    const { origin } = await startWall({
      sideFailures: [
        {
          pair: 'notification',
          walk: 'Postcode lookup',
          postcode: 'SW1A 2AA',
          side: 'converted',
          detail: 'unreachable | /converted/start answered 500'
        }
      ]
    })

    const $ = await wallOf(origin)

    expect($('#side-failures h2').text()).toBe(
      'Sides that did not reach a page (1)'
    )
    expect($('#side-failures .side-failure').text()).toBe(
      'notification: Postcode lookup, postcode SW1A 2AA, converted side: unreachable | /converted/start answered 500'
    )
  })

  it('lists accepted and sent-back pages apart from those waiting, with no buttons', async () => {
    const accepted = failedPage()
    const sentBack = failedPage({
      step: 4,
      pageId: 'standard-walk-step-4',
      pictures: {
        lifted: 'standard-walk-step-4-lifted.png',
        converted: 'standard-walk-step-4-converted.png',
        difference: 'standard-walk-step-4-difference.png'
      }
    })
    const decision = (page, outcome) => ({
      pairId: page.pairId,
      walk: page.walk,
      postcode: null,
      step: page.step,
      outcome,
      madeOn: {
        liftedText: page.liftedText,
        convertedText: page.convertedText,
        difference: page.difference
      }
    })
    const { origin } = await startWall({
      pages: [accepted, sentBack],
      decisions: [
        decision(accepted, 'accepted'),
        decision(sentBack, 'sentBack')
      ]
    })

    const $ = await wallOf(origin)

    expect($('#undecided h2').text()).toBe('Waiting for a decision (0)')
    expect($('#accepted h3').text()).toBe('notification: Standard walk, step 3')
    expect($('#sent-back h3').text()).toBe(
      'notification: Standard walk, step 4'
    )
    expect($('#accepted button, #sent-back button')).toHaveLength(0)
  })

  it('writes an accepted decision to the record and then shows the page as accepted', async () => {
    quietInfoLog()
    const { origin, recordFile } = await startWall({ pages: [failedPage()] })

    const response = await decide(origin, {
      pairId: 'notification',
      pageId: 'standard-walk-step-3',
      outcome: 'accepted'
    })

    expect(response.status).toBe(302)
    expect(readConversionRecord(recordFile).decisions).toEqual([
      expect.objectContaining({
        pairId: 'notification',
        walk: 'Standard walk',
        step: 3,
        outcome: 'accepted'
      })
    ])
    const $ = await wallOf(origin)
    expect($('#undecided h2').text()).toBe('Waiting for a decision (0)')
    expect($('#accepted h3').text()).toBe('notification: Standard walk, step 3')
  })

  it('says no check has been run when there is no result', async () => {
    const { origin } = await startWall()

    const $ = await wallOf(origin)

    expect($('#no-check').text()).toContain('No check has been run.')
  })

  it('answers 404 and logs the path where the check is not offered, for the wall and for a decision', async () => {
    const warned = recordWarnings(vi)
    const { origin, recordFile } = await startWall({
      pages: [failedPage()],
      isOffered: () => false
    })

    const wall = await fetch(`${origin}/tools/conversion-check`)
    const decision = await decide(origin, {
      pairId: 'notification',
      pageId: 'standard-walk-step-3',
      outcome: 'accepted'
    })

    expect([wall.status, decision.status]).toEqual([404, 404])
    expect(warned).toEqual([
      [
        'Refused a request on /tools/conversion-check: the conversion check is not offered here'
      ],
      [
        'Refused a request on /tools/conversion-check/decisions: the conversion check is not offered here'
      ]
    ])
    expect(readConversionRecord(recordFile).decisions).toEqual([])
  })

  it('serves a picture of the last run', async () => {
    const { origin } = await startWall({ pages: [failedPage()] })

    const response = await fetch(
      `${origin}/tools/conversion-check/pictures/notification/standard-walk-step-3-lifted.png`
    )

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('image/png')
  })

  it('answers 404 and logs the pair and file for a picture that is not there or is not a plain name', async () => {
    const warned = recordWarnings(vi)
    const { origin } = await startWall({ pages: [failedPage()] })

    const missing = await fetch(
      `${origin}/tools/conversion-check/pictures/notification/nothing.png`
    )
    const leaving = await fetch(
      `${origin}/tools/conversion-check/pictures/notification/..%2Fresult.json`
    )

    expect([missing.status, leaving.status]).toEqual([404, 404])
    expect(warned).toEqual([
      [
        { pairId: 'notification', fileName: 'nothing.png' },
        'Refused conversion-check picture: not a plain name or not there'
      ],
      [
        { pairId: 'notification', fileName: '../result.json' },
        'Refused conversion-check picture: not a plain name or not there'
      ]
    ])
  })

  it('answers 404 and logs the pair and page for a decision on a page the last run does not hold', async () => {
    const warned = recordWarnings(vi)
    const { origin, recordFile } = await startWall({ pages: [failedPage()] })

    const response = await decide(origin, {
      pairId: 'notification',
      pageId: 'no-such-step',
      outcome: 'accepted'
    })

    expect(response.status).toBe(404)
    expect(warned).toEqual([
      [
        'Refused a decision on pair notification, page no-such-step: the last run holds no such failing page'
      ]
    ])
    expect(readConversionRecord(recordFile).decisions).toEqual([])
  })

  it('answers 400 and logs the pair and page for an outcome that is not a decision', async () => {
    const warned = recordWarnings(vi)
    const { origin } = await startWall({ pages: [failedPage()] })

    const response = await decide(origin, {
      pairId: 'notification',
      pageId: 'standard-walk-step-3',
      outcome: 'maybe'
    })

    expect(response.status).toBe(400)
    expect(warned).toEqual([
      [
        'Refused a decision on pair notification, page standard-walk-step-3: "maybe" is not accepted or sentBack'
      ]
    ])
  })
})
