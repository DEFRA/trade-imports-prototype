import { describe, it, expect, afterEach } from 'vitest'
import { takenPageEnvironment } from './taken-page-environment'

const fs = require('fs')
const path = require('path')
const { trackTempDirs } = require('../../../test-support/content-folder')

const { tempDir, removeAll } = trackTempDirs()

const write = (root, name, content) => {
  fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true })
  fs.writeFileSync(path.join(root, name), content)
}

const setUp = () => {
  const checkoutDir = tempDir('checkout')
  const overlaysDir = tempDir('overlays')
  write(
    checkoutDir,
    'node_modules/govuk-frontend/dist/govuk/components/radios/macro.njk',
    '{% macro govukRadios(params) %}CHECKOUT RADIOS {{ params.name }}{% endmacro %}'
  )
  return { overlay: { checkoutDir }, overlaysDir }
}

afterEach(removeAll)

describe('#takenPageEnvironment', () => {
  it('renders the macros of the checkout govuk-frontend, not the Kit one', () => {
    const { overlay, overlaysDir } = setUp()
    write(overlaysDir, 'page.html', '{{ govukRadios({ name: "pick" }) }}')

    const html = takenPageEnvironment({ overlay, overlaysDir }).render(
      'page.html',
      {}
    )

    expect(html).toBe('CHECKOUT RADIOS pick')
  })

  it('renders a custom template from the overlays folder, exactly as written', () => {
    const { overlay, overlaysDir } = setUp()
    write(overlaysDir, 'plants/views/arrival.html', '<p>Custom page text</p>')

    const html = takenPageEnvironment({ overlay, overlaysDir }).render(
      'plants/views/arrival.html',
      {}
    )

    expect(html).toBe('<p>Custom page text</p>')
  })

  it('renders an engine page type on the body-only layout, with none of the Kit chrome', () => {
    const { overlay, overlaysDir } = setUp()
    write(
      overlaysDir,
      'page.html',
      '{% extends "layouts/main.html" %}{% block content %}Only the body{% endblock %}{% block header %}HEADER{% endblock %}'
    )

    const html = takenPageEnvironment({ overlay, overlaysDir }).render(
      'page.html',
      {}
    )

    expect(html.trim()).toBe('Only the body')
  })
})

describe('#takenPageEnvironment template changes', () => {
  it('renders a custom template again with its new text after the file is rewritten', () => {
    const { overlay, overlaysDir } = setUp()
    write(overlaysDir, 'plants/views/arrival.html', '<p>First text</p>')
    const environment = takenPageEnvironment({ overlay, overlaysDir })
    environment.render('plants/views/arrival.html', {})

    write(overlaysDir, 'plants/views/arrival.html', '<p>Second text</p>')

    expect(
      takenPageEnvironment({ overlay, overlaysDir }).render(
        'plants/views/arrival.html',
        {}
      )
    ).toBe('<p>Second text</p>')
  })
})
