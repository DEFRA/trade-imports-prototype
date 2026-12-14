import { describe, it, expect } from 'vitest'
import { readForm, readErrorSummary, putBodyInMain } from './real-page'

const PAGE = `<!DOCTYPE html>
<html><head><title>Error: Where from? - Notification - GOV.UK</title>
<link rel="stylesheet" href="/public/real.css"><script src="/public/real.js"></script></head>
<body><header>Real header</header><div class="govuk-phase-banner">Beta</div>
<a class="govuk-back-link" href="/back-here">Back</a>
<main id="main-content">
<div class="govuk-error-summary"><ul class="govuk-error-summary__list">
<li><a href="#country">Select a country</a></li></ul></div>
<h1>Where from?</h1>
<form method="post">
<input type="hidden" name="crumb" value="c1">
<input type="hidden" name="concurrencyToken" value="t7">
<div class="govuk-form-group"><fieldset><legend>Pick one</legend>
<div class="govuk-radios__item"><input id="pick" name="pick" type="radio" value="a" checked><label for="pick">Option A</label><div id="pick-item-hint" class="govuk-hint">About A</div></div>
<div class="govuk-radios__item"><input id="pick-2" name="pick" type="radio" value="b"><label for="pick-2">Option B</label></div>
</fieldset></div>
<div class="govuk-form-group"><fieldset><legend>Choose some</legend>
<input id="many" name="many" type="checkbox" value="x" checked><label for="many">X</label>
<input id="many-2" name="many" type="checkbox" value="y"><label for="many-2">Y</label>
</fieldset></div>
<div class="govuk-form-group"><label class="govuk-label" for="country">Country</label>
<select id="country" name="country"><option value="">Select</option><option value="FR" selected>France</option><option value="ES">Spain</option></select></div>
<div class="govuk-form-group"><label class="govuk-label" for="notes">Notes</label><textarea id="notes" name="notes">Some notes</textarea></div>
<div class="govuk-form-group"><label class="govuk-label" for="number">Number</label><input id="number" name="number" class="govuk-input" type="text" value="12"></div>
<div class="moj-datepicker"><div class="govuk-form-group"><label class="govuk-label" for="arrivalDate">Arrival date</label><input id="arrivalDate" name="arrivalDate" class="govuk-input" type="text" value="01/02/2026"></div></div>
<div class="govuk-date-input"><fieldset><legend>Leaves</legend>
<input id="leaves-day" name="leaves-day" class="govuk-input" type="text" value="3">
<input id="leaves-month" name="leaves-month" class="govuk-input" type="text" value="4">
<input id="leaves-year" name="leaves-year" class="govuk-input" type="text" value="2027"></fieldset></div>
<button class="govuk-button" name="action" value="continue">Save and continue</button>
<button class="govuk-button" name="action" value="hub">Save and return</button>
</form></main><footer>Real footer</footer></body></html>`

const fieldNamed = (form, name) =>
  form.fields.find((field) => field.name === name)

describe('#readForm', () => {
  const form = readForm(PAGE)

  it('reads radios with each option label, hint, value and checked state', () => {
    expect(fieldNamed(form, 'pick')).toMatchObject({
      kind: 'radios',
      label: 'Pick one',
      options: [
        { value: 'a', label: 'Option A', hint: 'About A', checked: true },
        { value: 'b', label: 'Option B', checked: false }
      ]
    })
  })

  it('reads checkboxes with their checked options', () => {
    expect(
      fieldNamed(form, 'many').options.map(({ value, checked }) => [
        value,
        checked
      ])
    ).toEqual([
      ['x', true],
      ['y', false]
    ])
  })

  it('reads a select with its whole list', () => {
    expect(fieldNamed(form, 'country')).toMatchObject({
      kind: 'select',
      label: 'Country',
      options: [
        { value: '', label: 'Select' },
        { value: 'FR', label: 'France', checked: true },
        { value: 'ES', label: 'Spain', checked: false }
      ]
    })
  })

  it('reads a text input, a textarea, a MoJ date picker and date input parts', () => {
    expect(fieldNamed(form, 'number')).toMatchObject({
      kind: 'text',
      value: '12'
    })
    expect(fieldNamed(form, 'notes')).toMatchObject({
      kind: 'textarea',
      value: 'Some notes'
    })
    expect(fieldNamed(form, 'arrivalDate')).toMatchObject({
      kind: 'date-picker',
      value: '01/02/2026'
    })
    expect(fieldNamed(form, 'leaves')).toMatchObject({
      kind: 'date-parts',
      controls: ['leaves-day', 'leaves-month', 'leaves-year'],
      values: { 'leaves-day': '3', 'leaves-month': '4', 'leaves-year': '2027' }
    })
  })

  it('reads the concurrency token, the hidden fields, the submit controls and the heading', () => {
    expect(form.concurrencyToken).toBe('t7')
    expect(form.hiddenFields).toEqual([
      { name: 'crumb', value: 'c1' },
      { name: 'concurrencyToken', value: 't7' }
    ])
    expect(form.submitControls.map(({ name, value }) => [name, value])).toEqual(
      [
        ['action', 'continue'],
        ['action', 'hub']
      ]
    )
    expect(form.heading).toBe('Where from?')
  })
})

describe('#readErrorSummary', () => {
  it('reads each message with the name of the field it points at', () => {
    expect(readErrorSummary(PAGE)).toEqual([
      { message: 'Select a country', field: 'country' }
    ])
  })
})

describe('#putBodyInMain', () => {
  const placed = putBodyInMain(PAGE, {
    bodyHtml: '<h1>Taken</h1>',
    title: 'Taken title'
  })

  it('keeps the header, banner, Back link, footer and asset tags exactly as given', () => {
    for (const kept of [
      '<header>Real header</header><div class="govuk-phase-banner">Beta</div>',
      '<a class="govuk-back-link" href="/back-here">Back</a>',
      '<footer>Real footer</footer>',
      '<link rel="stylesheet" href="/public/real.css"><script src="/public/real.js"></script>'
    ]) {
      expect(placed).toContain(kept)
    }
  })

  it('replaces the main content with exactly the body', () => {
    expect(placed).toContain('<main id="main-content"><h1>Taken</h1></main>')
  })

  it('puts the taken title in the real title pattern', () => {
    expect(placed).toContain(
      '<title>Taken title - Notification - GOV.UK</title>'
    )
  })
})
