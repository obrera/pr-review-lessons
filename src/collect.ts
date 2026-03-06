import { fetchIssueComments, fetchPulls, fetchReviews, fetchThreads } from './github.ts'
import { readStore, shouldSyncPr, toPrKey, writeStore } from './store.ts'
import type { PrEntry } from './types.ts'

export type CollectOptions = {
  forceAll: boolean
  forcePr: number[]
  output: string
  repo: string
}

export type CollectResult = {
  skipped: number[]
  synced: number[]
  totalPrs: number
}

export async function collectPrData(options: CollectOptions): Promise<CollectResult> {
  const pulls = await fetchPulls(options.repo)
  const store = await readStore(options.output, options.repo)
  store.repo = options.repo

  const forcePrNumbers = new Set(options.forcePr)
  const synced: number[] = []
  const skipped: number[] = []

  for (const pull of pulls) {
    const key = toPrKey(pull.number)
    const existing = store.prs[key]

    if (
      !shouldSyncPr({
        existing,
        forceAll: options.forceAll,
        forcePrNumbers,
        number: pull.number,
        updatedAt: pull.updatedAt,
      })
    ) {
      skipped.push(pull.number)
      continue
    }

    const [comments, reviews, threads] = await Promise.all([
      fetchIssueComments(options.repo, pull.number),
      fetchReviews(options.repo, pull.number),
      fetchThreads(options.repo, pull.number),
    ])

    const nextEntry: PrEntry = {
      comments,
      number: pull.number,
      reviews,
      state: pull.state,
      syncedAt: new Date().toISOString(),
      threads,
      title: pull.title,
      updatedAt: pull.updatedAt,
    }

    store.prs[key] = nextEntry
    synced.push(pull.number)
  }

  await writeStore(options.output, store)

  return {
    skipped,
    synced,
    totalPrs: pulls.length,
  }
}
