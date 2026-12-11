import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  makeTempDir,
  removeTempDir,
  writeJourney
} from '../test-support/content-folder'

const HOOKS_DIR = path.join(__dirname, '../.claude/hooks')

function homepageYaml(id, version) {
  return `id: ${id}\nhomepage:\n  family: renew\n  version: '${version}'\npages: []\n`
}

describe('agent guards', () => {
  let projectDir

  function answerOf(guard, editedFile) {
    return answerToToolCall(guard, {
      tool_name: 'Edit',
      tool_input: { file_path: path.join(projectDir, editedFile) }
    })
  }

  function answerToCommand(guard, command) {
    return answerToToolCall(guard, {
      tool_name: 'Bash',
      tool_input: { command }
    })
  }

  function answerToToolCall(guard, toolCall) {
    const input = JSON.stringify(toolCall)
    const output = execFileSync(path.join(HOOKS_DIR, guard), {
      input,
      encoding: 'utf8',
      env: { ...process.env, CLAUDE_PROJECT_DIR: projectDir }
    })
    return output ? JSON.parse(output).hookSpecificOutput : null
  }

  beforeEach(() => {
    projectDir = makeTempDir('project')
    const contentDir = path.join(projectDir, 'content')
    writeJourney(contentDir, 'renew-1', {
      yaml: homepageYaml('renew-1', '1'),
      pages: {}
    })
    writeJourney(contentDir, 'renew-2', {
      yaml: homepageYaml('renew-2', '2'),
      pages: {}
    })
  })

  afterEach(() => {
    removeTempDir(projectDir)
  })

  describe('latest version guard', () => {
    it('asks, naming the latest version, before an older version is edited', () => {
      const answer = answerOf(
        'guard-latest-version.sh',
        'content/renew-1/pages/start.md'
      )

      expect(answer.permissionDecision).toBe('ask')
      expect(answer.permissionDecisionReason).toContain(
        'renew-2 (version 2) is the latest'
      )
    })

    it('says nothing when the latest version is edited', () => {
      expect(
        answerOf('guard-latest-version.sh', 'content/renew-2/pages/start.md')
      ).toBeNull()
    })

    it('asks before a shell redirect writes into an older version', () => {
      const answer = answerToCommand(
        'guard-latest-version.sh',
        'echo x > content/renew-1/page.md'
      )

      expect(answer.permissionDecision).toBe('ask')
      expect(answer.permissionDecisionReason).toContain(
        'renew-2 (version 2) is the latest'
      )
    })

    it('says nothing when a shell command only reads an older version', () => {
      expect(
        answerToCommand(
          'guard-latest-version.sh',
          'cat content/renew-1/pages/start.md'
        )
      ).toBeNull()
    })
  })

  describe('written copy guard', () => {
    it('asks before shared copy is edited', () => {
      const answer = answerOf(
        'guard-written-copy.sh',
        'content/shared/one-login/one-login-email.md'
      )

      expect(answer.permissionDecision).toBe('ask')
      expect(answer.permissionDecisionReason).toContain('Written copy guard')
    })

    it('asks before an in-place sed edits shared copy', () => {
      const answer = answerToCommand(
        'guard-written-copy.sh',
        "sed -i '' 's/a/b/' content/shared/one-login/one-login-email.md"
      )

      expect(answer.permissionDecision).toBe('ask')
      expect(answer.permissionDecisionReason).toContain('Written copy guard')
    })

    it('says nothing when a shell command only reads shared copy', () => {
      expect(
        answerToCommand(
          'guard-written-copy.sh',
          'cat content/shared/one-login/one-login-email.md'
        )
      ).toBeNull()
    })

    it('says nothing when a journey page is edited', () => {
      expect(
        answerOf('guard-written-copy.sh', 'content/renew-2/pages/start.md')
      ).toBeNull()
    })
  })
})
