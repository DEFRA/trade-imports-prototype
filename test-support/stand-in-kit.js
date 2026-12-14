const fs = require('fs')
const { isAnswering } = require('../app/lib/real-journeys/port-probe')

const POLL_MS = 100

const stayUntilFileExists = async (file) => {
  while (!fs.existsSync(file)) {
    await new Promise((resolve) => setTimeout(resolve, POLL_MS))
  }
}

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
  if (process.env.KIT_STAY_UNTIL_FILE) {
    await stayUntilFileExists(process.env.KIT_STAY_UNTIL_FILE)
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
