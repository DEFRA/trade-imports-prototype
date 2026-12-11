import { pathToFileURL } from 'node:url'

const [seederFile] = process.argv.slice(2)
const { SEED_SHAPES } = await import(pathToFileURL(seederFile).href)

process.stdout.write(String(Object.keys(SEED_SHAPES).length))
