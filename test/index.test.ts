import { expect, test } from 'bun:test'
import { parsePrKey, shouldSyncPr, toPrKey } from '../src/store.ts'

test('toPrKey and parsePrKey roundtrip', () => {
  const key = toPrKey(52)
  expect(key).toBe('pr-52')
  expect(parsePrKey(key)).toBe(52)
})

test('parsePrKey returns null for invalid values', () => {
  expect(parsePrKey('52')).toBeNull()
  expect(parsePrKey('pr-abc')).toBeNull()
  expect(parsePrKey('pull-52')).toBeNull()
})

test('shouldSyncPr false when unchanged and not forced', () => {
  const value = shouldSyncPr({
    existing: {
      comments: [],
      number: 52,
      reviews: [],
      state: 'MERGED',
      syncedAt: '2026-03-06T00:00:00.000Z',
      threads: [],
      title: 'Test PR',
      updatedAt: '2026-03-06T00:00:00.000Z',
    },
    forceAll: false,
    forcePrNumbers: new Set(),
    number: 52,
    updatedAt: '2026-03-06T00:00:00.000Z',
  })

  expect(value).toBeFalse()
})

test('shouldSyncPr true when updated or forced', () => {
  const existing = {
    comments: [],
    number: 52,
    reviews: [],
    state: 'OPEN' as const,
    syncedAt: '2026-03-06T00:00:00.000Z',
    threads: [],
    title: 'Test PR',
    updatedAt: '2026-03-06T00:00:00.000Z',
  }

  expect(
    shouldSyncPr({
      existing,
      forceAll: false,
      forcePrNumbers: new Set(),
      number: 52,
      updatedAt: '2026-03-07T00:00:00.000Z',
    }),
  ).toBeTrue()

  expect(
    shouldSyncPr({
      existing,
      forceAll: true,
      forcePrNumbers: new Set(),
      number: 52,
      updatedAt: existing.updatedAt,
    }),
  ).toBeTrue()

  expect(
    shouldSyncPr({
      existing,
      forceAll: false,
      forcePrNumbers: new Set([52]),
      number: 52,
      updatedAt: existing.updatedAt,
    }),
  ).toBeTrue()
})
