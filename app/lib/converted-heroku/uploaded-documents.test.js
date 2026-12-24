import { describe, expect, it } from 'vitest'
import { journeyContext } from '../../../test-support/converted-journey-context'

const {
  documentTypeLabelOf,
  documentTypeOptionsOf
} = require('./uploaded-documents')

const typeOptionsOf = (journeyId) =>
  documentTypeOptionsOf(
    journeyContext(journeyId).pageWordsOf('upload-documents')
  )

const textOfOption = (options, value) =>
  options.find((option) => option.value === value).text

describe('the label of a document type', () => {
  const healthCertificateOptions = typeOptionsOf(
    'live-animals-research-round-2'
  )
  const itahcOptions = typeOptionsOf('import-notification')

  it.each([
    ['itahc', 'health-certificate'],
    ['health-certificate', 'health-certificate']
  ])(
    'labels a %s document with the %s option where the journey lists the health certificate',
    (documentType, listedType) => {
      expect(documentTypeLabelOf(healthCertificateOptions, documentType)).toBe(
        textOfOption(healthCertificateOptions, listedType)
      )
    }
  )

  it('labels a health-certificate document with the itahc option where the journey lists the ITAHC', () => {
    expect(documentTypeLabelOf(itahcOptions, 'health-certificate')).toBe(
      textOfOption(itahcOptions, 'itahc')
    )
  })

  it('labels a type the journey does not list, and is no certificate, with the type itself', () => {
    expect(documentTypeLabelOf(itahcOptions, 'no-such-type')).toBe(
      'no-such-type'
    )
  })
})
