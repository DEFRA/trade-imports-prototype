const fs = require('fs')
const { isAnswering } = require('../app/lib/real-journeys/port-probe')

const main = async () => {
  const record = JSON.parse(
    fs.readFileSync(process.env.REAL_JOURNEYS_RECORD, 'utf8')
  )
  const overlays = await Promise.all(
    record.overlays.map(async (overlay) => ({
      ...overlay,
      answeredWhenKitStarted: overlay.port
        ? await isAnswering(overlay.port)
        : false
    }))
  )
  fs.writeFileSync(process.env.KIT_REPORT, JSON.stringify({ overlays }))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
