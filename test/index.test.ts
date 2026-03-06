import { expect, test } from 'bun:test'
import { greet } from '../src/index.ts'

test('greet function returns correct greeting', () => {
  expect(greet('Alice')).toBe('Hello, Alice from pr-review-lessons!')
})

test('greet function defaults to World if no name is provided', () => {
  expect(greet()).toBe('Hello, World from pr-review-lessons!')
})
