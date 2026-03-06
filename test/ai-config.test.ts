import { expect, test } from 'bun:test'
import { resolveAiConfig } from '../src/ai-config.ts'

test('resolveAiConfig returns null when AI is not configured', () => {
  const result = resolveAiConfig({ aiEnabled: false }, {})
  expect(result).toBeNull()
})

test('resolveAiConfig defaults to Gemini when explicitly enabled', () => {
  const result = resolveAiConfig({ aiEnabled: true }, { GEMINI_API_KEY: 'gem-key' })

  expect(result).toEqual({
    apiKey: 'gem-key',
    baseUrl: undefined,
    model: 'gemini-2.0-flash',
    provider: 'gemini',
  })
})

test('resolveAiConfig builds OpenAI-compatible defaults for Ollama', () => {
  const result = resolveAiConfig({ aiEnabled: false, aiProvider: 'ollama' }, {})

  expect(result).toEqual({
    apiKey: 'not-needed',
    baseUrl: 'http://127.0.0.1:11434/v1',
    model: 'llama3.1',
    provider: 'ollama',
  })
})

test('resolveAiConfig throws for Gemini without an API key', () => {
  expect(() => resolveAiConfig({ aiEnabled: false, aiProvider: 'gemini' }, {})).toThrow(
    'Gemini AI provider requires an API key',
  )
})

test('resolveAiConfig validates base URL', () => {
  expect(() => resolveAiConfig({ aiBaseUrl: 'not-a-url', aiEnabled: false, aiProvider: 'lmstudio' }, {})).toThrow(
    'Invalid AI base URL: not-a-url',
  )
})
