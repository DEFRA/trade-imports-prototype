import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['**/*.test.js'],
    exclude: ['tests/**', 'node_modules/**', '.tmp/**', '.real-frontends/**']
  }
})
