const USAGE = [
  'Usage: npm run walkthrough -- [options]',
  '',
  'Walks every scenario and example in the prototype page by page, and makes',
  'a report with a picture of each page, a video and a trace, and a demo page.',
  'With no options it walks every journey and opens the demo page.',
  '',
  'Options:',
  '  --journey <id>[,<id>]  walk only these journeys: a content journey id, an',
  '                         overlay id, or heroku. Repeat it for more',
  '  --no-open              do not open the demo page when done (agents',
  '                         always use this: opening it waits for Ctrl+C)',
  '  --show                 open the last demo page again, without walking',
  '  --fast                 skip the human pacing, to check the stories still',
  '                         reach the end, not to watch them',
  '  --ci                   what the walkthroughs workflow runs: every',
  '                         journey, with no demo page opened',
  '  --help                 show this help'
].join('\n')

const FLAGS = Object.freeze({
  '--show': 'show',
  '--fast': 'fast',
  '--ci': 'ci',
  '--help': 'help',
  '-h': 'help'
})

const splitList = (value) =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item !== '')

const emptyOptions = () => ({
  journeys: [],
  open: true,
  show: false,
  fast: false,
  ci: false,
  help: false
})

const readJourneyValue = (argv, index) => {
  const arg = argv[index]
  if (arg.startsWith('--journey=')) {
    return { value: arg.slice('--journey='.length), consumed: 1 }
  }
  const value = argv[index + 1]
  return value === undefined || value.startsWith('--')
    ? { value: null, consumed: 1 }
    : { value, consumed: 2 }
}

const parseWalkthroughArgs = (argv) => {
  const options = emptyOptions()
  const problems = []
  let index = 0
  while (index < argv.length) {
    const arg = argv[index]
    if (FLAGS[arg]) {
      options[FLAGS[arg]] = true
      index += 1
    } else if (arg === '--no-open') {
      options.open = false
      index += 1
    } else if (arg === '--journey' || arg.startsWith('--journey=')) {
      const { value, consumed } = readJourneyValue(argv, index)
      if (value === null) {
        problems.push(
          '--journey needs a journey id after it, like --journey apply-juggling-licence.'
        )
      } else {
        options.journeys.push(...splitList(value))
      }
      index += consumed
    } else {
      problems.push(`"${arg}" is not an option walkthrough knows.`)
      index += 1
    }
  }
  options.journeys = [...new Set(options.journeys)]
  if (options.ci) {
    options.open = false
  }
  return { options, problems }
}

module.exports = { USAGE, parseWalkthroughArgs }
