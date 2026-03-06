import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import type { PrEntry, PrReviewStore } from './types.ts'

export function toPrKey(number: number): string {
  return `pr-${number}`
}

export function parsePrKey(key: string): number | null {
  const match = /^pr-(\d+)$/.exec(key)
  if (!match) {
    return null
  }

  const value = match[1]
  if (!value) {
    return null
  }

  return Number.parseInt(value, 10)
}

export function shouldSyncPr(options: {
  existing: PrEntry | undefined
  forceAll: boolean
  forcePrNumbers: Set<number>
  number: number
  updatedAt: string
}): boolean {
  const { existing, forceAll, forcePrNumbers, number, updatedAt } = options

  if (forceAll) {
    return true
  }

  if (forcePrNumbers.has(number)) {
    return true
  }

  if (!existing) {
    return true
  }

  return existing.updatedAt !== updatedAt
}

export async function readStore(path: string, repo: string): Promise<PrReviewStore> {
  if (!existsSync(path)) {
    return { prs: {}, repo }
  }

  const file = await readFile(path, 'utf8')
  const parsed = JSON.parse(file) as Partial<PrReviewStore>
  return {
    prs: parsed.prs ?? {},
    repo: parsed.repo ?? repo,
  }
}

export async function writeStore(path: string, data: PrReviewStore): Promise<void> {
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, `${JSON.stringify(data, null, 2)}\n`, 'utf8')
}
