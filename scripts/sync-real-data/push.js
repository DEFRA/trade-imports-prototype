const { execFileSync } = require('child_process')
const { git } = require('../../app/lib/real-journeys/git-remote')
const {
  closePullRequest,
  openPullRequest,
  openPullRequestsOnBranchesStarting
} = require('./pull-request')

const DATA_FOLDER = 'app/data'
const BRANCH_PREFIX = 'chore/NO_JIRA-sync-real-data-'

const CHECKS = [
  { name: 'unit tests', command: 'npm', args: ['test'] },
  {
    name: 'synced data spec',
    command: 'npm',
    args: ['run', 'test:fit:ci', '--', 'tests/e2e/real-data.spec.js']
  }
]

const dataHasChanged = (cwd) =>
  git(['status', '--porcelain', '--', DATA_FOLDER], { cwd }) !== ''

const failureOf = ({ check, cwd, env }) => {
  try {
    execFileSync(check.command, check.args, {
      cwd,
      env: { ...process.env, ...env },
      stdio: 'pipe'
    })
    return undefined
  } catch (error) {
    return { check, error }
  }
}

const firstFailedCheck = ({ checks, cwd, env }) => {
  for (const check of checks) {
    const failure = failureOf({ check, cwd, env })
    if (failure) {
      return failure
    }
  }
  return undefined
}

const outputOf = (error) =>
  [error.stderr, error.stdout]
    .map((output) => output?.toString().trim())
    .filter(Boolean)
    .join('\n') || String(error)

const branchNamedFor = (now) => {
  const iso = now.toISOString()
  return `${BRANCH_PREFIX}${iso.slice(0, 10)}-${iso.slice(11, 16).replace(':', '')}`
}

const bodyOf = (commitsRead) =>
  [
    'Refreshes the synced data under `app/data/` from the real frontends.',
    '',
    'The real frontends change, and the lifted Heroku pages read their stub data, so a weekly sync keeps it in step.',
    '',
    'Commits read:',
    ...commitsRead.map((commit) => `- ${commit}`),
    '',
    'Checks: the unit tests and the synced data spec passed before this was opened.'
  ].join('\n')

const closeEarlierPullRequests = ({ cwd, env, branch, opened, print }) => {
  const earlierPullRequests = openPullRequestsOnBranchesStarting({
    branchPrefix: BRANCH_PREFIX,
    cwd,
    env
  }).filter((pullRequest) => pullRequest.headRefName !== branch)
  for (const earlier of earlierPullRequests) {
    closePullRequest({
      number: earlier.number,
      comment: `Replaced by ${opened}`,
      cwd,
      env
    })
    print(`Closed ${earlier.url}, replaced by ${opened}`)
  }
}

const pushSync = ({
  repoRoot,
  commitsRead,
  checks = CHECKS,
  now = new Date(),
  env = {},
  print = console.log
}) => {
  if (!dataHasChanged(repoRoot)) {
    print('Nothing under app/data changed, so no pull request was opened')
    return { opened: false, failed: false }
  }
  const failure = firstFailedCheck({ checks, cwd: repoRoot, env })
  if (failure) {
    print(
      `The ${failure.check.name} failed on the synced data, so no pull request was opened`
    )
    print(outputOf(failure.error))
    return { opened: false, failed: true }
  }
  const branch = branchNamedFor(now)
  git(['checkout', '-b', branch], { cwd: repoRoot })
  git(['add', DATA_FOLDER], { cwd: repoRoot })
  git(['commit', '--message', 'chore: sync the real frontends data'], {
    cwd: repoRoot
  })
  git(['push', 'origin', `refs/heads/${branch}:refs/heads/${branch}`], {
    cwd: repoRoot
  })
  const opened = openPullRequest({
    title: 'chore: sync the real frontends data',
    body: bodyOf(commitsRead),
    branch,
    cwd: repoRoot,
    env
  })
  print(`Opened ${opened} from ${commitsRead.join(', ')}`)
  closeEarlierPullRequests({ cwd: repoRoot, env, branch, opened, print })
  return { opened: true, failed: false }
}

module.exports = { pushSync, BRANCH_PREFIX }
