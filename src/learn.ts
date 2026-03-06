import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { enhanceLessonsWithAi } from './ai.ts'
import type { ResolvedAiConfig } from './ai-config.ts'
import { readStore } from './store.ts'
import type { LearnOutput, PrReviewStore } from './types.ts'

export type LearnOptions = {
  ai?: ResolvedAiConfig | null
  input: string
  output: string
  repo: string
  top: number
}

type FeedbackItem = {
  author: string
  body: string
}

function cleanFeedback(body: string): string {
  return body
    .replaceAll(/```[\s\S]*?```/g, ' ')
    .replaceAll(/`[^`]*`/g, ' ')
    .replaceAll(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replaceAll(/[>#*_-]/g, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim()
}

function sentenceCandidates(body: string): string[] {
  return cleanFeedback(body)
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length >= 20)
}

function isActionable(sentence: string): boolean {
  const lower = sentence.toLowerCase()
  return [
    'please',
    'consider',
    'should',
    'must',
    'avoid',
    'nit',
    'suggest',
    'instead',
    'why',
    'can we',
    'could we',
  ].some((token) => lower.includes(token))
}

function normalizeLesson(sentence: string): string {
  return sentence
    .toLowerCase()
    .replaceAll(/[^a-z0-9\s]/g, '')
    .replaceAll(/\s+/g, ' ')
    .trim()
}

function collectFeedback(store: PrReviewStore): FeedbackItem[] {
  const feedback: FeedbackItem[] = []

  for (const pr of Object.values(store.prs)) {
    for (const comment of pr.comments) {
      feedback.push({ author: comment.author, body: comment.body })
    }

    for (const review of pr.reviews) {
      if (review.body.trim()) {
        feedback.push({ author: review.author, body: review.body })
      }
    }

    for (const thread of pr.threads) {
      for (const comment of thread.comments) {
        feedback.push({ author: comment.author, body: comment.body })
      }
    }
  }

  return feedback
}

export function buildLessons(store: PrReviewStore, top: number): LearnOutput {
  const feedback = collectFeedback(store)
  const reviewerCount = new Map<string, number>()
  const lessonMap = new Map<string, { count: number; examples: string[] }>()

  for (const item of feedback) {
    reviewerCount.set(item.author, (reviewerCount.get(item.author) ?? 0) + 1)

    for (const sentence of sentenceCandidates(item.body)) {
      if (!isActionable(sentence)) {
        continue
      }

      const key = normalizeLesson(sentence)
      if (!key) {
        continue
      }

      const entry = lessonMap.get(key)
      if (!entry) {
        lessonMap.set(key, { count: 1, examples: [sentence] })
      } else {
        entry.count += 1
        if (entry.examples.length < 3) {
          entry.examples.push(sentence)
        }
      }
    }
  }

  const topLessons = Array.from(lessonMap.entries())
    .map(([lesson, data]) => ({ count: data.count, examples: data.examples, lesson }))
    .sort((a, b) => b.count - a.count)
    .slice(0, top)

  const reviewerStats = Array.from(reviewerCount.entries())
    .map(([author, comments]) => ({ author, comments }))
    .sort((a, b) => b.comments - a.comments)

  return {
    generatedAt: new Date().toISOString(),
    repo: store.repo,
    reviewerStats,
    topLessons,
    totalFeedbackItems: feedback.length,
  }
}

export async function runLearn(options: LearnOptions): Promise<LearnOutput> {
  const store = await readStore(options.input, options.repo)
  let learned = buildLessons(store, options.top)

  if (options.ai) {
    try {
      learned = await enhanceLessonsWithAi(learned, options.ai)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.warn(`AI lesson enhancement skipped: ${message}`)
    }
  }

  await mkdir(dirname(options.output), { recursive: true })
  await writeFile(options.output, `${JSON.stringify(learned, null, 2)}\n`, 'utf8')
  return learned
}
