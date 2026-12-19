const { annotate, goTo, pageStep, press } = require('./steps')
const { walkOnward } = require('./walk-onward')

const HUB = 'notification-hub'
const SUBMITTED = 'notification-submitted'
const COMPLETED = /^completed?$/i

const endsWithPage = (name) => (url) => url.pathname.endsWith(`/${name}`)

const isHub = endsWithPage(HUB)
const isSubmitted = endsWithPage(SUBMITTED)

const tasksOf = (page) =>
  page.locator('.app-notification-hub-tasklist__item').evaluateAll((items) =>
    items.map((item) => ({
      href: item.querySelector('a')?.getAttribute('href'),
      status: item.querySelector('.govuk-tag')?.textContent.trim() ?? ''
    }))
  )

const nextTaskOf = async (page, visited) =>
  (await tasksOf(page)).find(
    (task) =>
      task.href && !visited.has(task.href) && !COMPLETED.test(task.status)
  )

const walkTask = async (walk, task) => {
  await pageStep(walk, {
    action: () =>
      press(walk, walk.page.locator(`a[href="${task.href}"]`).first())
  })
  await walkOnward(walk, { answersFor: () => ({}), stopBefore: isHub })
}

const walkHeroku = async (walk, story) => {
  await goTo(walk, story.basePath)
  await goTo(walk, story.start)
  const visited = new Set()
  for (;;) {
    const task = await nextTaskOf(walk.page, visited)
    if (!task) {
      break
    }
    visited.add(task.href)
    annotate(walk, 'Task', `${task.href} (${task.status})`)
    await walkTask(walk, task)
  }
  await walkOnward(walk, {
    answersFor: () => ({}),
    stopAt: isSubmitted
  })
}

module.exports = { walkHeroku }
