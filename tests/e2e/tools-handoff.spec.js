const { test, expect } = require('@playwright/test')
const fs = require('fs')
const path = require('path')
const { loadYaml } = require('../../app/lib/journey-engine/yaml')
const { gotoTools, hasJourney } = require('./helpers/journey')
const { loadJourney } = require('../../app/lib/journey-engine/loader')
const {
  handoffLine,
  pageHandoff,
  journeyHandoffs,
  LABELS
} = require('../../app/lib/journey-engine/history')

const journeyId = 'apply-juggling-licence'
const present = hasJourney(journeyId)
const journey = present ? loadJourney(journeyId) : { pages: [] }
const yamlFile = path.join(
  __dirname,
  '../../content',
  journeyId,
  'journey.yaml'
)
const stamped = present
  ? (loadYaml(fs.readFileSync(yamlFile, 'utf8')).pages || [])
      .filter((page) => page.handoff)
      .map((page) => page.id)
  : []

test.describe('design handoff', () => {
  test.skip(!present, `the ${journeyId} example has been removed`)

  test('the example journey has handed-over pages to show', () => {
    expect(stamped.length).toBeGreaterThan(0)
    expect(
      journeyHandoffs(journey)
        .map((item) => item.id)
        .sort()
    ).toEqual([...stamped].sort())
  })

  test('screen wall tags every handed-over screen and no other', async ({
    page
  }) => {
    await gotoTools(page, journeyId)
    await page.getByRole('tab', { name: 'Screens' }).click()
    for (const id of stamped) {
      const card = page.locator(`#screen-${id}`)
      await expect(card).toHaveClass(/wall-card--handoff/)
      await expect(card.locator('.wall-card__handoff .govuk-tag')).toHaveText(
        new RegExp(`^\\s*(${LABELS.ready}|${LABELS.changed})\\s*$`)
      )
    }
    const tagged = page.locator('.wall-card--handoff:not(.wall-card--variant)')
    await expect(tagged).toHaveCount(stamped.length)
  })

  test('screens tab lists the handoffs with their git tag', async ({
    page
  }) => {
    await gotoTools(page, journeyId)
    await page.getByRole('tab', { name: 'Screens' }).click()
    const summary = page.locator('#handoffs summary')
    await expect(summary).toHaveText(
      `Ready for development (${stamped.length} screens)`
    )
    await summary.click()
    const table = page.locator('#handoffs table')
    await expect(table.locator('tbody tr')).toHaveCount(stamped.length)
    for (const item of journeyHandoffs(journey)) {
      // By the "See screen" anchor, not the id as text: "housing" is also
      // part of "not-housing"
      const row = table.locator('tbody tr', {
        has: page.locator(`a[href="#screen-${item.id}"]`)
      })
      await expect(row).toContainText(item.on)
      await expect(row).toContainText(item.tag)
      const copyLink = row.getByRole('link', { name: 'Copy at handoff' })
      if (item.fileUrl) {
        await expect(copyLink).toHaveAttribute('href', item.fileUrl)
      } else {
        await expect(copyLink).toHaveCount(0)
      }
      if (item.datedUrl) {
        await expect(row.locator('.govuk-tag')).toHaveText(item.label)
        await expect(row.locator('.handoffs__picture iframe')).toHaveAttribute(
          'src',
          `${item.datedUrl}?preview=1&embed=1`
        )
      }
    }
  })

  test('homepage card counts the pages ready for development', async ({
    page
  }) => {
    await page.goto('/')
    const card = page
      .locator('.journey-card', {
        has: page.locator(`code:text-is("${journeyId}")`)
      })
      .first()
    const ready = journeyHandoffs(journey).filter((item) => !item.changed)
    if (ready.length) {
      await expect(
        card.locator('.journey-card__handoff .govuk-tag').first()
      ).toContainText('ready for development')
    }
  })

  test('homepage card starts the journey in handoff mode', async ({ page }) => {
    const committed = journeyHandoffs(journey).some((item) => item.frozenUrl)
    test.skip(!committed, 'no committed handoff to freeze')
    await page.goto('/')
    const card = page
      .locator('.journey-card', {
        has: page.locator(`code:text-is("${journeyId}")`)
      })
      .first()
    // An older version's card sits in the closed "Previous versions" details
    const previous = page.locator('details.govuk-details', { has: card })
    if (await previous.count()) {
      await previous.locator(':scope > summary').click()
    }
    await card.locator('.journey-card__ready').click()
    await expect(page).toHaveURL(
      new RegExp(`/handoffs/${journeyId}/latest/${journey.start}\\?preview=1$`)
    )
    await expect(page.locator('.app-frozen-banner')).toBeVisible()
  })
})

test.describe('handoff history', () => {
  // A page the journey really stamps, so the blame line exists in its yaml
  const samplePage = journey.pages.find((page) => page.handoff)
  test.skip(!samplePage, `no page of ${journeyId} has a handoff date`)

  test('finds the handoff line inside the right page entry', () => {
    const text = [
      'pages:',
      '  - id: start',
      '    shared: true',
      '  - id: best-trick',
      '    field: best-trick',
      '    handoff: 2026-09-17',
      '  - id: your-details',
      '    handoff: 2026-09-01'
    ].join('\n')
    expect(handoffLine(text, 'best-trick')).toBe(6)
    expect(handoffLine(text, 'your-details')).toBe(8)
    expect(handoffLine(text, 'start')).toBeNull()
  })

  test('pages without a handoff report nothing', () => {
    expect(pageHandoff(journey, { ...samplePage, handoff: null })).toBeNull()
  })

  test('reads the deployed manifest in preference to git', () => {
    const manifest = {
      pages: {
        [`${journeyId}/${samplePage.id}`]: {
          stampedAt: '2026-09-17T09:00:00Z',
          stampCommit: 'abc123',
          lastChanged: '2026-09-18T10:00:00Z',
          changed: true,
          uncommitted: false
        }
      }
    }
    const result = pageHandoff(journey, samplePage, { manifest })
    expect(result.source).toBe('manifest')
    expect(result.changed).toBe(true)
    expect(result.label).toBe(LABELS.changed)
    expect(result.lastChangedOn).toBe('2026-09-18')
    expect(result.tag).toBe(`handoff/${journeyId}/${samplePage.handoff}`)
  })

  test('with no manifest and no git it still says ready for development', () => {
    const noGit = () => {
      throw new Error('git: not found')
    }
    const result = pageHandoff(journey, samplePage, {
      manifest: null,
      exec: noGit
    })
    expect(result.label).toBe(LABELS.ready)
    expect(result.changed).toBe(false)
    expect(result.source).toBe('git')
  })

  test('a preview variant id does not end the page entry', () => {
    const text = [
      'pages:',
      '  - id: check-your-answers',
      '    preview:',
      '      variants:',
      '        - id: business',
      '          label: Business account',
      '    handoff: 2026-10-22',
      '  - id: confirmation'
    ].join('\n')
    expect(handoffLine(text, 'check-your-answers')).toBe(7)
    expect(handoffLine(text, 'business')).toBeNull()
  })

  // A git that blames the sample page's handoff line on one commit and
  // holds its copy there as `then` and at HEAD as `now`
  const fakeGit = (then, now) => {
    const stamp = 'a'.repeat(40)
    const file = samplePage.contentFile.split(path.sep).join('/')
    const yamlLines = fs.readFileSync(yamlFile, 'utf8').split('\n')
    const stampLine = handoffLine(yamlLines.join('\n'), samplePage.id)
    return (cmd, args, options) => {
      if (args[0] === 'blame') {
        return yamlLines
          .map((text, i) => {
            const commit = i + 1 === stampLine ? stamp : 'b'.repeat(40)
            return `${commit} ${i + 1} ${i + 1} 1\ncommitter-time 1789000000\n\t${text}`
          })
          .join('\n')
      }
      if (args[0] === 'log') {
        return `\x012026-09-18T10:00:00+01:00\n${file}\n`
      }
      if (args[0] === 'cat-file' && args.includes('--batch')) {
        const yamlText = yamlLines.join('\n')
        return options.input
          .trim()
          .split('\n')
          .map(
            () =>
              `${'c'.repeat(40)} blob ${Buffer.byteLength(yamlText)}\n${yamlText}\n`
          )
          .join('')
      }
      if (args[0] === 'cat-file') {
        return options.input
          .trim()
          .split('\n')
          .map((key) =>
            key === `${stamp}:${file}`
              ? then
              : key === `HEAD:${file}`
                ? now
                : `${key} missing`
          )
          .join('\n')
      }
      return ''
    }
  }

  test('copy that differs from the handoff commit means changed since handoff', () => {
    const exec = fakeGit('1'.repeat(40), '2'.repeat(40))
    const result = pageHandoff(journey, samplePage, { manifest: null, exec })
    expect(result.changed).toBe(true)
    expect(result.stampCommit).toBe('a'.repeat(40))
    expect(result.lastChangedOn).toBe('2026-09-18')
    expect(result.label).toBe(LABELS.changed)
  })

  test('copy edited and put back is still ready for development', () => {
    const exec = fakeGit('1'.repeat(40), '1'.repeat(40))
    const result = pageHandoff(journey, samplePage, { manifest: null, exec })
    expect(result.changed).toBe(false)
    expect(result.stampCommit).toBe('a'.repeat(40))
    expect(result.label).toBe(LABELS.ready)
  })
})

test.describe('marking ready for development from the wall', () => {
  const {
    readHandoff,
    readHandoffLine,
    writeHandoff
  } = require('../../app/lib/journey-engine/handoff-marks')
  test.skip(!present, `the ${journeyId} example has been removed`)
  const text = present ? fs.readFileSync(yamlFile, 'utf8') : ''
  const pages = present ? loadYaml(text).pages : []
  const unstamped = present ? pages.find((page) => !page.handoff).id : null

  test('adds the date to the end of the page entry and nothing else', () => {
    const marked = writeHandoff(text, unstamped, '2026-10-22')
    const before = text.split('\n')
    const added = marked.split('\n').filter((line) => !before.includes(line))
    expect(added).toEqual(['    handoff: 2026-10-22'])
    expect(readHandoff(marked, unstamped)).toBe('2026-10-22')
    const after = loadYaml(marked).pages
    expect(after.filter((page) => page.id !== unstamped)).toEqual(
      pages.filter((page) => page.id !== unstamped)
    )
    expect(writeHandoff(marked, unstamped, null)).toBe(text)
  })

  test('moves an existing date in place', () => {
    const id = stamped[0]
    const moved = writeHandoff(text, id, '2030-01-01')
    expect(moved.split('\n')).toHaveLength(text.split('\n').length)
    expect(readHandoff(moved, id)).toBe('2030-01-01')
    expect(writeHandoff(moved, id, readHandoff(text, id))).toBe(text)
  })

  test('hands over again on the same day with a comment on the line', () => {
    const id = stamped[0]
    const on = readHandoff(text, id)
    const again = writeHandoff(text, id, on, 'handed over again at 14:32')
    const before = text.split('\n')
    const added = again.split('\n').filter((line) => !before.includes(line))
    expect(added).toEqual([`    handoff: ${on} # handed over again at 14:32`])
    expect(readHandoffLine(again, id)).toEqual({
      on,
      note: 'handed over again at 14:32'
    })
    expect(writeHandoff(again, id, on)).toBe(text)
  })

  test('refuses a page the journey does not have, or a bad date', () => {
    expect(() => writeHandoff(text, 'no-such-page', '2026-10-22')).toThrow()
    expect(() => writeHandoff(text, unstamped, '22/10/2026')).toThrow()
  })

  test('the card menu offers to mark an unstamped page', async ({ page }) => {
    await gotoTools(page, journeyId)
    await page.getByRole('tab', { name: 'Screens' }).click()
    const card = page.locator(`#screen-${unstamped}`)
    await card.locator('summary').click()
    await expect(
      card.getByRole('button', { name: 'Mark ready for development' })
    ).toBeVisible()
  })
})
