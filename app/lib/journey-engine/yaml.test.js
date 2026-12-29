import { describe, expect, it } from 'vitest'
import { loadYaml } from './yaml'
import { parseMarkdownFile } from './loader'

describe('loadYaml', () => {
  it('gives undefined for empty text', () => {
    expect(loadYaml('')).toBeUndefined()
  })

  it('gives undefined for text holding only blank lines', () => {
    expect(loadYaml('\n  \n\t\n')).toBeUndefined()
  })

  it('gives undefined for text holding only comments and blank lines', () => {
    expect(
      loadYaml('# a comment\n\n  # an indented comment\r\n')
    ).toBeUndefined()
  })

  it('parses a document', () => {
    expect(loadYaml('# pages\npages:\n  - id: start\n')).toEqual({
      pages: [{ id: 'start' }]
    })
  })

  it('throws on invalid YAML', () => {
    expect(() => loadYaml('pages: [start')).toThrow(/unexpected end/i)
  })
})

describe('parseMarkdownFile frontmatter', () => {
  it('loads an empty frontmatter block as no frontmatter', () => {
    expect(parseMarkdownFile('---\n\n---\n# Heading\n', 'page.md')).toEqual({
      frontmatter: {},
      body: '# Heading\n'
    })
  })

  it('loads a comment-only frontmatter block as no frontmatter', () => {
    expect(
      parseMarkdownFile('---\n# no settings yet\n---\n# Heading\n', 'page.md')
    ).toEqual({ frontmatter: {}, body: '# Heading\n' })
  })

  it('refuses invalid frontmatter YAML, naming the file', () => {
    expect(() =>
      parseMarkdownFile('---\ntitle: [open\n---\n# Heading\n', 'page.md')
    ).toThrow(/^page\.md: invalid frontmatter YAML/)
  })
})
