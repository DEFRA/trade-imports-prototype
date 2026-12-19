const { spawn } = require('child_process')

const keepMacAwakeWhile = (pid) => {
  if (process.platform !== 'darwin') {
    return
  }
  const holder = spawn('caffeinate', ['-s', '-i', '-w', String(pid)], {
    detached: true,
    stdio: 'ignore'
  })
  holder.on('error', (error) =>
    console.warn(
      `Could not stop the Mac sleeping while process ${pid} runs its browser specs`,
      error
    )
  )
  holder.unref()
}

module.exports = { keepMacAwakeWhile }
