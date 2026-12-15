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
  '  --handoff <tag>        walk the journey as handed over at a tag, such as',
  '                         handoff/apply-juggling-licence/2026-10-23, through',
  '                         its frozen copy. Needs --set',
  '  --set <set>            the real set the handoff is compared with, such as',
  '                         high-risk-plants. Needs --handoff',
  '  --no-open              do not open the demo page when done (agents',
  '                         always use this: opening it waits for Ctrl+C)',
  '  --show                 open the last demo page again, without walking',
  '  --fast                 skip the human pacing, to check the stories still',
  '                         reach the end, not to watch them',
  '  --ci                   what the walkthroughs workflow runs: every',
  '                         journey, with no demo page opened',
  '  --help                 show this help'
].join('\n')

const HANDOFF_TAG = /^handoff\/([a-z0-9][a-z0-9-]*)\/(\d{4}-\d{2}-\d{2})$/

const FLAGS = Object.freeze({
  '--show': 'show',
  '--fast': 'fast',
  '--ci': 'ci',
  '--help': 'help',
  '-h': 'help'
})

const VALUE_FLAGS = ['--journey', '--handoff', '--set']

const NEEDS_VALUE = {
  '--journey':
    '--journey needs a journey id after it, like --journey apply-juggling-licence.',
  '--handoff':
    '--handoff needs a tag after it, like --handoff handoff/apply-juggling-licence/2026-10-23.',
  '--set': '--set needs a set after it, like --set high-risk-plants.'
}

const splitList = (value) =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item !== '')

const emptyOptions = () => ({
  journeys: [],
  handoff: null,
  set: null,
  open: true,
  show: false,
  fast: false,
  ci: false,
  help: false
})

const valueFlagOf = (arg) =>
  VALUE_FLAGS.find((flag) => arg === flag || arg.startsWith(`${flag}=`))

const readFlagValue = (argv, index, flag) => {
  const arg = argv[index]
  if (arg.startsWith(`${flag}=`)) {
    return { value: arg.slice(flag.length + 1), consumed: 1 }
  }
  const value = argv[index + 1]
  return value === undefined || value.startsWith('--')
    ? { value: null, consumed: 1 }
    : { value, consumed: 2 }
}

const applyValue = (options, flag, value) => {
  if (flag === '--journey') {
    options.journeys.push(...splitList(value))
  } else if (flag === '--handoff') {
    options.handoff = value
  } else {
    options.set = value
  }
}

const handoffProblems = (options) => {
  const problems = []
  if (options.handoff && !HANDOFF_TAG.test(options.handoff)) {
    problems.push(
      `"${options.handoff}" is not a handoff tag. A tag reads handoff/<journey>/<YYYY-MM-DD>.`
    )
  }
  if (options.handoff && !options.set) {
    problems.push('--handoff needs --set, the real set to compare it with.')
  }
  if (options.set && !options.handoff) {
    problems.push('--set only goes with --handoff.')
  }
  if (options.handoff && options.journeys.length > 0) {
    problems.push(
      '--handoff walks the journey its tag names, so it cannot go with --journey.'
    )
  }
  return problems
}

const parseWalkthroughArgs = (argv) => {
  const options = emptyOptions()
  const problems = []
  let index = 0
  while (index < argv.length) {
    const arg = argv[index]
    const flag = valueFlagOf(arg)
    if (FLAGS[arg]) {
      options[FLAGS[arg]] = true
      index += 1
    } else if (arg === '--no-open') {
      options.open = false
      index += 1
    } else if (flag) {
      const { value, consumed } = readFlagValue(argv, index, flag)
      if (value === null) {
        problems.push(NEEDS_VALUE[flag])
      } else {
        applyValue(options, flag, value)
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
  return { options, problems: [...problems, ...handoffProblems(options)] }
}

const handoffOf = (tag) => {
  const [, journeyId, date] = HANDOFF_TAG.exec(tag)
  return { journeyId, date }
}

module.exports = { USAGE, parseWalkthroughArgs, handoffOf }
