const PREVIEW_PARAM = 'preview'
const VARIANT_PARAM = 'variant'
const SCENARIO_PARAM = '_scenario'
const COPY_PARAM = 'copy'
const PREVIEW_COPY_PARAM = '_copy'

const isStructuredPreview = (pagePreview) =>
  ['data', 'variants', 'label', 'description'].some((key) => key in pagePreview)

module.exports = {
  PREVIEW_PARAM,
  VARIANT_PARAM,
  SCENARIO_PARAM,
  COPY_PARAM,
  PREVIEW_COPY_PARAM,
  isStructuredPreview
}
