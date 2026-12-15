const fs = require('fs')
const path = require('path')
const yaml = require('js-yaml')
const { loadJourney } = require('../journey-engine/loader')
const { git } = require('./git-remote')
const { shownNamesOf } = require('./overlay-pages')

const REPO_ROOT = path.join(__dirname, '..', '..', '..')

const contentRepoRoot = () => process.env.CONTENT_JOURNEY_REPO_ROOT ?? REPO_ROOT

class GitHistoryUnreadableError extends Error {
  constructor(repoRoot, cause) {
    super(`The git history of ${repoRoot} cannot be read: ${cause.message}`, {
      cause
    })
    this.name = 'GitHistoryUnreadableError'
  }
}

const unreadableWhenGitFails = (repoRoot, readGit) => {
  try {
    return readGit()
  } catch (error) {
    throw new GitHistoryUnreadableError(repoRoot, error)
  }
}

const pathsOf = (repoRoot) => ({
  contentDir: path.join(repoRoot, 'content'),
  viewsDir: path.join(repoRoot, 'app', 'views'),
  libDir: path.join(repoRoot, 'app', 'lib')
})

const hasContentJourney = ({ repoRoot, journeyId }) => {
  const journeyIdPattern = /^[a-z0-9][a-z0-9-]*$/
  return (
    journeyIdPattern.test(journeyId) &&
    fs.existsSync(
      path.join(pathsOf(repoRoot).contentDir, journeyId, 'journey.yaml')
    )
  )
}

const filesUnder = (dir) =>
  fs.existsSync(dir)
    ? fs
        .readdirSync(dir, { withFileTypes: true })
        .sort((first, second) => first.name.localeCompare(second.name))
        .flatMap((entry) =>
          entry.isDirectory()
            ? filesUnder(path.join(dir, entry.name))
            : [path.join(dir, entry.name)]
        )
    : []

const portCommitOf = ({ repoRoot, file }) =>
  git(['log', '--diff-filter=A', '--format=%H', '--', file], { cwd: repoRoot })
    .split('\n')
    .filter(Boolean)
    .at(-1)

const isChangedSincePort = ({
  repoRoot,
  journeyId,
  pageFile,
  templateFile
}) => {
  const files = [pageFile, templateFile].filter(Boolean)
  const portCommit = portCommitOf({ repoRoot, file: pageFile })
  if (!portCommit) {
    console.warn(
      `Content journey ${journeyId}: no commit added ${pageFile}, so the page is kept as changed`
    )
    return true
  }
  const isUncommitted =
    git(['status', '--porcelain', '--', ...files], { cwd: repoRoot }) !== ''
  return (
    isUncommitted ||
    git(['log', '--format=%H', `${portCommit}..HEAD`, '--', ...files], {
      cwd: repoRoot
    }) !== ''
  )
}

const assertGitHistoryReadable = (repoRoot) =>
  unreadableWhenGitFails(repoRoot, () => {
    const prefix = git(['rev-parse', '--show-prefix'], { cwd: repoRoot })
    if (prefix !== '') {
      throw new Error(`${repoRoot} is inside another git repository`)
    }
    const isShallow = git(['rev-parse', '--is-shallow-repository'], {
      cwd: repoRoot
    })
    if (isShallow === 'true') {
      throw new Error(
        `${repoRoot} is a shallow checkout and needs full history: run git fetch --unshallow`
      )
    }
  })

const controlsOf = (page, viewsDir) => {
  const kindOf = new Map(
    (page.content.fields ?? []).map((field) => [field.name, field.type])
  )
  return shownNamesOf(page, viewsDir).map((name) => ({
    name,
    kind: kindOf.get(name) ?? (page.type === 'custom' ? null : page.type)
  }))
}

const pageOf = ({
  page,
  rawEntry,
  journeyId,
  repoRoot,
  viewsDir,
  contentDir
}) => {
  const templateFile =
    page.type === 'custom'
      ? path.relative(repoRoot, path.join(viewsDir, `${page.template}.html`))
      : undefined
  const pageFile = path.relative(
    repoRoot,
    path.resolve(path.dirname(contentDir), page.contentFile)
  )
  return {
    id: page.id,
    pageFile,
    entry: rawEntry,
    type: page.type,
    heading: page.content.heading,
    controls: controlsOf(page, viewsDir),
    options: page.content.options.map(({ value, label }) => ({
      value: String(value),
      label
    })),
    hint: page.content.hint ?? null,
    button: page.content.button,
    template: templateFile ?? null,
    links: page.links,
    next: page.next ?? null,
    changedSincePort: unreadableWhenGitFails(repoRoot, () =>
      isChangedSincePort({ repoRoot, journeyId, pageFile, templateFile })
    )
  }
}

const readPages = ({
  journey,
  raw,
  journeyId,
  repoRoot,
  viewsDir,
  contentDir
}) => {
  assertGitHistoryReadable(repoRoot)
  return journey.pages.map((page) =>
    pageOf({
      page,
      rawEntry: raw.pages.find(({ id }) => id === page.id),
      journeyId,
      repoRoot,
      viewsDir,
      contentDir
    })
  )
}

/**
 * A content journey as adoption reads it: each page in journey order with
 * its page file, journey.yaml entry, heading, controls, options, hint,
 * button, template, links, rules and
 * whether it changed since the commit that added its page file; whether the
 * journey marks a research round as open; the journey's own files outside
 * `content/<journey>/`; and the journey-level keys that do not carry.
 *
 * @param {object} args
 * @param {string} args.journeyId - A journey with a `content/<id>/journey.yaml`
 * @param {string} [args.repoRoot] - The prototype's repo root, which must be the top of a git checkout
 * @throws {GitHistoryUnreadableError} when the repo root is not a readable git checkout
 */
const readContentJourney = ({ journeyId, repoRoot = REPO_ROOT }) => {
  const openRound = 'open'
  const keysThatDoNotCarry = ['session', 'preview', 'scenarios', 'research']
  const { contentDir, viewsDir, libDir } = pathsOf(repoRoot)
  const journey = loadJourney(journeyId, { contentDir })
  const raw = yaml.load(
    fs.readFileSync(path.join(contentDir, journeyId, 'journey.yaml'), 'utf8')
  )
  const relativeTo = (files) =>
    files.map((file) => path.relative(repoRoot, file))
  return {
    journey: journeyId,
    researchRoundOpen: raw.researchRound === openRound,
    pages: readPages({
      journey,
      raw,
      journeyId,
      repoRoot,
      viewsDir,
      contentDir
    }),
    ownFiles: {
      hooks: relativeTo(filesUnder(path.join(libDir, journeyId))),
      views: relativeTo(filesUnder(path.join(viewsDir, journeyId)))
    },
    keysThatDoNotCarry: keysThatDoNotCarry.filter((key) => key in raw)
  }
}

module.exports = {
  readContentJourney,
  hasContentJourney,
  GitHistoryUnreadableError,
  contentRepoRoot
}
