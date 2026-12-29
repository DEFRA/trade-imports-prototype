import { describe, expect, it } from 'vitest'

const { withFastPacedWalk } = require('../../test-support/fast-paced-page-walk')
const {
  answerForm,
  buttonToPress,
  fillMissingText,
  lookupAnswer,
  primaryButton
} = require('./answer-form')

const TODAY = new Date('2026-12-14T09:00:00Z')

describe('the answer a control is given', () => {
  it('is the answer under the control name', () => {
    expect(lookupAnswer({ ballCount: 'three' }, 'ballCount')).toBe('three')
  })

  it('is the answer at a bracketed or dotted path of the name', () => {
    const answers = { applicant: { fullName: 'Sam Smith' } }

    expect(lookupAnswer(answers, 'applicant[fullName]')).toBe('Sam Smith')
    expect(lookupAnswer(answers, 'applicant.fullName')).toBe('Sam Smith')
  })

  it('is the answer one level inside an answer that holds the control name', () => {
    const answers = { applicantDetails: { phone: '07700 900000' } }

    expect(lookupAnswer(answers, 'phone')).toBe('07700 900000')
  })

  it('is the answer under the camel case form of a hyphenated control name', () => {
    const answers = { applicantDetails: { fullName: 'Sam Smith' } }

    expect(lookupAnswer(answers, 'full-name')).toBe('Sam Smith')
  })

  it('is nothing when no answer has the name', () => {
    expect(lookupAnswer({ a: 1 }, 'b')).toBeUndefined()
  })

  it('gives each part of a date asked for as days from today', () => {
    const answers = { arrivalDate: { daysFromToday: 7 } }

    expect(lookupAnswer(answers, 'arrivalDate-day', { today: TODAY })).toBe(
      '21'
    )
    expect(lookupAnswer(answers, 'arrivalDate-month', { today: TODAY })).toBe(
      '12'
    )
    expect(lookupAnswer(answers, 'arrivalDate-year', { today: TODAY })).toBe(
      '2026'
    )
  })

  it('gives each part of a date written as day, month and year', () => {
    expect(lookupAnswer({ born: '3/4/2020' }, 'born-month')).toBe('4')
  })

  it('writes a date for a single date box', () => {
    const answers = { arrivalDate: { daysFromToday: 7 } }

    expect(lookupAnswer(answers, 'arrivalDate', { today: TODAY })).toBe(
      '21/12/2026'
    )
  })

  it('gives each part of a date written as year, month and day', () => {
    const answers = { arrivalDate: '2027-01-05' }

    expect(lookupAnswer(answers, 'arrivalDate-day')).toBe('5')
    expect(lookupAnswer(answers, 'arrivalDate-month')).toBe('1')
    expect(lookupAnswer(answers, 'arrivalDate-year')).toBe('2027')
  })

  it('writes a date written as year, month and day for a single date box', () => {
    expect(
      lookupAnswer({ arrivalDate: '2027-01-05' }, 'arrivalDate', {
        isDateControl: true
      })
    ).toBe('5/1/2027')
  })

  it('types a year, month and day answer as it is into a text control', () => {
    expect(lookupAnswer({ reference: '2027-01-05' }, 'reference')).toBe(
      '2027-01-05'
    )
  })
})

describe('the button that submits a form', () => {
  it('the primary button skips a submit button marked aria-hidden', async () => {
    await withFastPacedWalk(
      `
        <main id="main-content">
          <form method="post">
            <button type="submit" aria-hidden="true">Hidden duplicate</button>
            <button type="submit">Save and go on</button>
          </form>
        </main>`,
      async ({ page }) => {
        const button = await primaryButton(page)

        expect(await button.textContent()).toBe('Save and go on')
      }
    )
  })

  const twoButtonPage = `
    <main id="main-content">
      <form method="post">
        <button type="submit">Save and select</button>
        <button type="submit" class="govuk-button--secondary">Save and return</button>
      </form>
    </main>`

  it('the button to press is the offered button named by its text', async () => {
    await withFastPacedWalk(twoButtonPage, async ({ page }) => {
      const button = await buttonToPress(page, {
        pressButtonText: 'Save and return'
      })

      expect(await button.textContent()).toBe('Save and return')
    })
  })

  it('the button to press is the primary button when no button has the text', async () => {
    await withFastPacedWalk(twoButtonPage, async ({ page }) => {
      const button = await buttonToPress(page, { pressButtonText: 'Delete' })

      expect(await button.textContent()).toBe('Save and select')
    })
  })
})

const typeAheadPage = ({
  name = '',
  id,
  optionKind,
  options,
  otherFields = '',
  fillsSearchOnChoice = false
}) => `
  <main id="main-content">
    <form method="post">
      ${otherFields}
      <input type="search" id="${id}" ${name ? `name="${name}"` : ''} aria-controls="${id}-results" autocomplete="off">
      <ul id="${id}-results" hidden></ul>
      <input type="hidden" id="chosen" value="">
    </form>
  </main>
  <script>
    const options = ${JSON.stringify(options)}
    const optionKind = ${JSON.stringify(optionKind)}
    const fillsSearchOnChoice = ${JSON.stringify(fillsSearchOnChoice)}
    const search = document.getElementById(${JSON.stringify(id)})
    const results = document.getElementById(${JSON.stringify(`${id}-results`)})
    const chosen = document.getElementById('chosen')
    const rowFor = (option) => optionKind === 'checkbox'
      ? '<li><label><input type="checkbox" value="' + option + '"> ' + option + '</label></li>'
      : '<li><button type="button" value="' + option + '">' + option + '</button></li>'
    search.addEventListener('input', () => {
      if (search.value.length < 3) {
        results.hidden = true
        return
      }
      const matches = options.filter((option) =>
        option.toLowerCase().includes(search.value.toLowerCase())
      )
      results.innerHTML = matches.length > 0
        ? matches.map(rowFor).join('')
        : '<li>No results</li>'
      results.hidden = false
    })
    search.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !results.hidden) {
        search.value = ''
      }
    })
    results.addEventListener('click', (event) => {
      const option = event.target.closest('input, button')
      if (option) {
        if (fillsSearchOnChoice) {
          search.value = option.value
          results.hidden = true
        }
        chosen.value = [...chosen.value.split(',').filter(Boolean), option.value].join(',')
      }
    })
  </script>`

const chosenIn = (page) => page.locator('#chosen').inputValue()

describe('answering a type-ahead search', () => {
  it('chooses the checkbox option whose text contains the answer given under the search name', async () => {
    const page = typeAheadPage({
      name: 'commoditySearch',
      id: 'commodity-search',
      optionKind: 'checkbox',
      options: ['Domestic goats (Capra hircus)', 'Domestic cattle (Bos taurus)']
    })

    await withFastPacedWalk(page, async (walk) => {
      await answerForm(walk, { commoditySearch: 'Bos taurus' })

      expect(await chosenIn(walk.page)).toBe('Domestic cattle (Bos taurus)')
      await expect(
        walk.page.getByLabel('Domestic cattle (Bos taurus)').isChecked()
      ).resolves.toBe(true)
    })
  })

  it('chooses the button option whose text contains the answer given under the id of a search with no name', async () => {
    const page = typeAheadPage({
      id: 'port-of-entry',
      optionKind: 'button',
      options: ['Aberdeen Airport', 'Aberdeen Harbour']
    })

    await withFastPacedWalk(page, async (walk) => {
      await answerForm(walk, { portOfEntry: 'Harbour' })

      expect(await chosenIn(walk.page)).toBe('Aberdeen Harbour')
    })
  })

  it('leaves the chosen option in a search that fills itself on choice and closes its results', async () => {
    const page = typeAheadPage({
      id: 'country-of-origin',
      optionKind: 'button',
      options: ['France', 'Spain'],
      fillsSearchOnChoice: true
    })

    await withFastPacedWalk(page, async (walk) => {
      await answerForm(walk, { countryOfOrigin: 'France' })

      await expect(
        walk.page.locator('#country-of-origin').inputValue()
      ).resolves.toBe('France')
    })
  })

  it('chooses an option for each item of a list answer', async () => {
    const page = typeAheadPage({
      name: 'transitCountries',
      id: 'transit-country-search',
      optionKind: 'checkbox',
      options: ['Belgium', 'France', 'Spain']
    })

    await withFastPacedWalk(page, async (walk) => {
      await answerForm(walk, { transitCountries: ['Belgium', 'France'] })

      expect(await chosenIn(walk.page)).toBe('Belgium,France')
    })
  })

  it('types nothing into a search with no answer, however the missing text is filled in', async () => {
    const page = typeAheadPage({
      name: 'commoditySearch',
      id: 'commodity-search',
      optionKind: 'checkbox',
      options: ['Domestic cattle (Bos taurus)'],
      otherFields: '<input type="text" name="reference">'
    })

    await withFastPacedWalk(page, async (walk) => {
      await answerForm(walk, {})
      const notes = await fillMissingText(walk)

      expect(await walk.page.locator('#commodity-search').inputValue()).toBe('')
      expect(notes).toEqual([
        'reference: no answer given, so "Example" was typed'
      ])
    })
  })

  it('chooses nothing and notes the search and the answer when no option contains the answer', async () => {
    const page = typeAheadPage({
      name: 'countryOfOrigin',
      id: 'country-of-origin',
      optionKind: 'button',
      options: ['France', 'Spain']
    })
    const answer = 'Atlantis'

    await withFastPacedWalk(page, async (walk) => {
      await answerForm(walk, { countryOfOrigin: answer })

      expect(await chosenIn(walk.page)).toBe('')
      expect(walk.testInfo.annotations).toEqual([
        {
          type: 'Noted',
          description: `countryOfOrigin: no option contained "${answer}", so nothing was chosen`
        }
      ])
    })
  })

  it('chooses nothing and notes the search and the answer when the search shows no results list', async () => {
    const page = typeAheadPage({
      name: 'countryOfOrigin',
      id: 'country-of-origin',
      optionKind: 'button',
      options: ['France', 'Spain']
    })
    const answer = 'UK'

    await withFastPacedWalk(page, async (walk) => {
      await answerForm(walk, { countryOfOrigin: answer })

      expect(await chosenIn(walk.page)).toBe('')
      expect(walk.testInfo.annotations).toEqual([
        {
          type: 'Noted',
          description: `countryOfOrigin: no results were shown for "${answer}", so nothing was chosen`
        }
      ])
    })
  })
})
