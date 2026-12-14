const { readForm } = require('./real-page')
const { notificationPagePathOf } = require('./notification-path')
const { fetchReal } = require('./real-frontend-request')

const cookieHeaderOf = (setCookies) =>
  setCookies.map((raw) => raw.split(';')[0]).join('; ')

const unsubmittedNotificationOf = (outcome) =>
  outcome.seeded.find(({ submitted }) => !submitted)

/**
 * The form the real page renders for a seeded, unsubmitted notification,
 * read from the real frontend with a cookie jar of its own so no
 * participant's dashboard changes. Answers `{ form, seeded }`, or
 * `{ refusal: { status, location } }` when the page does not render.
 */
const readSeededPageForm = async ({ overlay, row, seedExamples }) => {
  const outcome = await seedExamples({ overlay })
  if (outcome.failure) {
    throw new Error(outcome.failure)
  }
  const seeded = unsubmittedNotificationOf(outcome)
  if (!seeded) {
    throw new Error(`Overlay ${overlay.id} seeded no unsubmitted notification`)
  }
  const real = await fetchReal(
    overlay,
    notificationPagePathOf(overlay, seeded.journeyId, row.slug),
    cookieHeaderOf(outcome.setCookies)
  )
  if (real.status !== 200) {
    console.log(
      `Overlay ${overlay.id}: page ${row.id} did not render for seeded notification ${seeded.journeyId}: ${real.status}${real.location ? ` to ${real.location}` : ''}`
    )
    return { refusal: { status: real.status, location: real.location } }
  }
  return { form: readForm(real.text), seeded }
}

module.exports = { readSeededPageForm }
