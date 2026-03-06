import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { buildGuideWithAi } from './ai.ts'
import type { ResolvedAiConfig } from './ai-config.ts'
import { buildLessons } from './learn.ts'
import { readStore } from './store.ts'
import type { LearnOutput } from './types.ts'

export type GuideOptions = {
  ai?: ResolvedAiConfig | null
  input: string
  output: string
  repo: string
  top: number
}

function buildDeterministicGuide(learned: LearnOutput): string {
  const lines: string[] = []
  lines.push(`# PR Review Lessons for ${learned.repo}`)
  lines.push('')
  lines.push(`Generated: ${learned.generatedAt}`)
  lines.push('')
  lines.push('## Why this exists')
  lines.push('')
  lines.push(
    'This guide summarizes recurring feedback from all PR reviewers (issue comments, review bodies, and thread comments) so agents can avoid repeat mistakes.',
  )
  lines.push('')
  lines.push('## Reviewer activity')
  lines.push('')

  for (const reviewer of learned.reviewerStats.slice(0, 10)) {
    lines.push(`- **${reviewer.author}**: ${reviewer.comments} feedback items`)
  }

  lines.push('')
  lines.push('## Recurring lessons')
  lines.push('')

  if (learned.topLessons.length === 0) {
    lines.push('- No actionable recurring lessons found yet. Collect more PRs and rerun `learn`/`guide`.')
  } else {
    for (const lesson of learned.topLessons) {
      lines.push(`### (${lesson.count}x) ${lesson.lesson}`)
      for (const example of lesson.examples) {
        lines.push(`- Example: ${example}`)
      }
      lines.push('')
    }
  }

  lines.push('## Practical pre-review checklist')
  lines.push('')
  lines.push('- Re-read changed files for naming, consistency, and obvious regressions.')
  lines.push('- Validate types/lint/tests before requesting review.')
  lines.push('- Address reviewer nits proactively (clarity, edge cases, docs).')
  lines.push('- Keep PR description in sync with final implementation.')
  lines.push('')

  return lines.join('\n')
}

export async function runGuide(options: GuideOptions): Promise<string> {
  const store = await readStore(options.input, options.repo)
  const learned = buildLessons(store, options.top)
  let markdown = buildDeterministicGuide(learned)

  if (options.ai) {
    try {
      markdown = await buildGuideWithAi(learned, options.ai)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.warn(`AI guide enhancement skipped: ${message}`)
    }
  }

  await mkdir(dirname(options.output), { recursive: true })
  await writeFile(options.output, `${markdown}\n`, 'utf8')
  return options.output
}
