import { pathToFileURL } from 'node:url'

const [jobJson] = process.argv.slice(2)
const { baseUrl, cookies, sessionCookieName, seederFile, clientFile } =
  JSON.parse(jobJson)

const received = new Map()

const realFetch = globalThis.fetch
globalThis.fetch = async (...args) => {
  const response = await realFetch(...args)
  for (const raw of response.headers.getSetCookie()) {
    const [pair] = raw.split(';')
    received.set(pair.slice(0, pair.indexOf('=')), raw)
  }
  return response
}

const valueOf = (raw) => {
  const [pair] = raw.split(';')
  return pair.slice(pair.indexOf('=') + 1)
}

const signInCookies = async () => {
  const response = await fetch(new URL('/auth/stub-sign-in', baseUrl), {
    redirect: 'manual'
  })
  if (response.status !== 302) {
    throw new Error(`Stub sign-in answered ${response.status}`)
  }
  return [...received].map(([name, raw]) => ({ name, value: valueOf(raw) }))
}

const startingCookies = async () =>
  cookies.some(({ name }) => name === sessionCookieName)
    ? cookies
    : [...cookies, ...(await signInCookies())]

const seedShape = async ({ seeder, client, name, shape }) => {
  const journeyId = await seeder.createNotification(client)
  try {
    await seeder.fillNotification(client, journeyId, shape)
    if (shape.submit) {
      await seeder.submitNotification(client, journeyId)
    }
  } catch (error) {
    throw new Error(`Seeding shape ${name} failed: ${error.message}`, {
      cause: error
    })
  }
  return { name, journeyId, submitted: Boolean(shape.submit) }
}

const seeder = await import(pathToFileURL(seederFile).href)
const { createJourneyClient } = await import(pathToFileURL(clientFile).href)
const client = {
  ...createJourneyClient(baseUrl, await startingCookies()),
  baseUrl
}

const seeded = []
let failure
try {
  for (const [name, shape] of Object.entries(seeder.SEED_SHAPES)) {
    seeded.push(await seedShape({ seeder, client, name, shape }))
  }
} catch (error) {
  failure = error.message
  process.exitCode = 1
}

process.stdout.write(
  JSON.stringify({ seeded, setCookies: [...received.values()], failure })
)
