const { execFileSync } = require('child_process')

const gh = (args, { cwd, env }) =>
  execFileSync('gh', args, {
    cwd,
    env: { ...process.env, ...env },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  }).trim()

const openPullRequest = ({ title, body, branch, ...where }) =>
  gh(
    [
      'pr',
      'create',
      '--base',
      'main',
      '--head',
      branch,
      '--title',
      title,
      '--body',
      body
    ],
    where
  )

const openPullRequestsOnBranchesStarting = ({ branchPrefix, ...where }) =>
  JSON.parse(
    gh(
      [
        'pr',
        'list',
        '--state',
        'open',
        '--json',
        'number,url,headRefName',
        '--limit',
        '100'
      ],
      where
    )
  ).filter((pullRequest) => pullRequest.headRefName.startsWith(branchPrefix))

const closePullRequest = ({ number, comment, ...where }) =>
  gh(['pr', 'close', String(number), '--comment', comment], where)

module.exports = {
  openPullRequest,
  openPullRequestsOnBranchesStarting,
  closePullRequest
}
