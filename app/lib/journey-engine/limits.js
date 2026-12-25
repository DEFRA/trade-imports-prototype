function limitsOf({ entry, frontmatter }) {
  return {
    min: entry.min !== undefined ? entry.min : frontmatter.min,
    max: entry.max !== undefined ? entry.max : frontmatter.max
  }
}

module.exports = { limitsOf }
