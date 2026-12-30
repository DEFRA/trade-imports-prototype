const { walkthrough } = require('./run')

walkthrough(process.argv.slice(2)).then((status) => {
  process.exitCode = status
})
