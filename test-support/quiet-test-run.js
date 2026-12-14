const { removeTempDir } = require('./content-folder')

/**
 * The hooks of a test file that opens servers and temporary folders:
 * `silenceConsole` (beforeEach) silences console log and warn output,
 * `closeAndRemove` (afterEach) closes what the test opened and removes its
 * temporary folders, and `restoreMocks` (afterEach) restores the mocks.
 *
 * @param {{ vi: object, closers: Array<() => Promise<void>>, tempDirs: string[] }} held
 * @returns {{ silenceConsole: () => void, closeAndRemove: () => Promise<void>, restoreMocks: () => void }}
 */
const quietTestRun = ({ vi, closers, tempDirs }) => ({
  silenceConsole: () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  },
  closeAndRemove: async () => {
    await Promise.all(closers.splice(0).map((close) => close()))
    tempDirs.splice(0).forEach(removeTempDir)
  },
  restoreMocks: () => {
    vi.restoreAllMocks()
  }
})

module.exports = { quietTestRun }
