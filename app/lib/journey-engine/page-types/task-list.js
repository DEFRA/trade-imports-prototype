const { evaluate, isSet, validateCondition } = require('../expressions')

const STATUS_KEYS = ['notStarted', 'inProgress', 'complete']

function settings({ entry, frontmatter, where, problems }) {
  const rows = entry.tasks
  if (!Array.isArray(rows) || rows.length === 0) {
    problems.push(`${where}: task-list pages need a non-empty 'tasks' list`)
  }
  const copy = frontmatter.tasks || {}
  const statuses = frontmatter.statuses || {}
  const tasks = (Array.isArray(rows) ? rows : []).map((row, i) => {
    const task = row && typeof row === 'object' ? row : {}
    if (!task.id || !task.page) {
      problems.push(`${where}.tasks[${i}]: needs an 'id' and a 'page'`)
    }
    if (!copy[task.id] || !copy[task.id].title) {
      problems.push(
        `${where}.tasks[${i}]: row '${task.id}' needs a title under 'tasks' in the page file`
      )
    }
    problems.push(...validateCondition(task.when, `${where}.tasks[${i}].when`))
    return {
      id: String(task.id || ''),
      page: String(task.page || ''),
      keys: [].concat(task.keys || []).map(String),
      when: task.when
    }
  })
  for (const key of STATUS_KEYS) {
    if (!statuses[key]) {
      problems.push(`${where}: needs a status word '${key}' under 'statuses'`)
    }
  }
  return { page: { tasks }, content: { taskCopy: copy, statuses } }
}

function storedKeys(journey) {
  const keys = new Set(journey.session)
  for (const page of journey.pages) {
    if (page.sessionKey) {
      keys.add(page.sessionKey)
    }
    for (const option of page.content.options) {
      ;(option.revealedFields || []).forEach((field) => keys.add(field.key))
    }
    Object.keys(page.set || {}).forEach((key) => keys.add(key))
  }
  return keys
}

function linkTaskRows(journey) {
  for (const page of journey.pages.filter((p) => p.type === 'task-list')) {
    page.links = page.tasks
      .filter((task) => journey.byId.has(task.page))
      .map((task) => {
        const copy = page.content.taskCopy[task.id]
        return { goto: task.page, text: (copy && copy.title) || task.id }
      })
  }
}

function checkJourney(journey, problems) {
  const stored = storedKeys(journey)
  for (const page of journey.pages.filter((p) => p.type === 'task-list')) {
    page.tasks.forEach((task, i) => {
      const where = `pages.${page.id}.tasks[${i}] ('${task.id}')`
      if (!journey.byId.has(task.page)) {
        problems.push(`${where}: unknown page '${task.page}'`)
      }
      for (const key of task.keys.filter((k) => !stored.has(k))) {
        problems.push(`${where}: no page of the journey stores '${key}'`)
      }
    })
  }
}

function statusOf(task, data) {
  const answered = task.keys.filter((key) => isSet(data[key]))
  if (task.keys.length > 0 && answered.length === task.keys.length) {
    return 'complete'
  }
  return answered.length > 0 ? 'inProgress' : 'notStarted'
}

function content(page, ctx, { toPath, plain }) {
  const rows = page.tasks
    .filter((task) => !task.when || evaluate(task.when, ctx))
    .map((task) => {
      const copy = page.content.taskCopy[task.id]
      const status = statusOf(task, ctx.data)
      return {
        id: task.id,
        title: plain(copy.title),
        hint: copy.hint ? plain(copy.hint) : undefined,
        href: toPath(task.page, ctx.journey, ctx),
        status,
        statusText: page.content.statuses[status]
      }
    })
  return { taskRows: rows }
}

module.exports = {
  TYPE: 'task-list',
  settings,
  linkJourney: linkTaskRows,
  checkJourney,
  statusOf,
  content
}
