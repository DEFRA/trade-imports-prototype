const fs = require('node:fs/promises')
const path = require('node:path')
const {
  normalisePostcode,
  isFullPostcode,
  outwardCodeOf,
  isOutwardCode,
  formatPostcode
} = require('./postcode')

const POSTCODE_DIR = path.join(
  __dirname,
  '..',
  '..',
  'data',
  'postcode-addresses'
)

const readOutwardFile = async ({ dir, outward }) => {
  try {
    return JSON.parse(
      await fs.readFile(path.join(dir, `${outward}.json`), 'utf8')
    )
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error
    }
    await fs.access(path.join(dir, 'manifest.json')).catch((err) => {
      throw new Error(`No postcode address files in ${dir}`, { cause: err })
    })
    return {}
  }
}

/**
 * The registered office addresses at one full UK postcode, read from that
 * postcode's outward-code file in the folder.
 *
 * @throws {Error} naming the folder, when the postcode's outward file is missing and the folder holds no manifest
 * @returns {Promise<
 *   | { status: 'missing' }
 *   | { status: 'invalid', input: string }
 *   | { status: 'found' | 'none', postcode: string, addresses: string[] }>}
 */
async function lookupPostcode(input, { dir = POSTCODE_DIR } = {}) {
  const postcode = normalisePostcode(input)
  if (!postcode) {
    return { status: 'missing' }
  }
  const outward = outwardCodeOf(postcode)
  if (!isFullPostcode(postcode) || !isOutwardCode(outward)) {
    return { status: 'invalid', input: String(input).trim() }
  }
  const byPostcode = await readOutwardFile({ dir, outward })
  const addresses = byPostcode[postcode] ?? []
  return {
    status: addresses.length ? 'found' : 'none',
    postcode: formatPostcode(postcode),
    addresses
  }
}

module.exports = { lookupPostcode, POSTCODE_DIR }
