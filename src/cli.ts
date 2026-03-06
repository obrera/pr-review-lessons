#!/usr/bin/env bun

import { resolveAiConfig } from './ai-config.ts'
import { collectPrData } from './collect.ts'
import { runGuide } from './guide.ts'
import { runLearn } from './learn.ts'

type ParsedFlags = {
  aiApiKey?: string
  aiBaseUrl?: string
  aiEnabled: boolean
  aiModel?: string
  aiProvider?: string
  forceAll: boolean
  forcePr: number[]
  input: string
  output: string
  repo: string
  top: number
}

const DEFAULT_DATA_FILE = 'data/pr-review-data.json'
const DEFAULT_GUIDE_FILE = 'GEMINI-LESSONS.md'
const DEFAULT_LEARN_FILE = 'data/pr-review-lessons.json'

function readCommand(argv: string[]): { args: string[]; command: string | null } {
  const [command, ...args] = argv
  if (!command) {
    return { args: [], command: null }
  }

  return { args, command }
}

function parseFlags(args: string[]): ParsedFlags {
  const flags: ParsedFlags = {
    aiEnabled: false,
    forceAll: false,
    forcePr: [],
    input: DEFAULT_DATA_FILE,
    output: DEFAULT_DATA_FILE,
    repo: '',
    top: 20,
  }

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i]
    const next = args[i + 1]

    if (arg === '--repo' && next) {
      flags.repo = next
      i += 1
      continue
    }

    if (arg === '--output' && next) {
      flags.output = next
      i += 1
      continue
    }

    if (arg === '--input' && next) {
      flags.input = next
      i += 1
      continue
    }

    if (arg === '--top' && next) {
      flags.top = Number.parseInt(next, 10)
      i += 1
      continue
    }

    if (arg === '--force-all') {
      flags.forceAll = true
      continue
    }

    if (arg === '--force-pr' && next) {
      flags.forcePr.push(Number.parseInt(next, 10))
      i += 1
      continue
    }

    if (arg === '--help' || arg === '-h') {
      printHelpAndExit(0)
    }

    if (arg === '--ai-enabled') {
      flags.aiEnabled = true
      continue
    }

    if (arg === '--ai-provider' && next) {
      flags.aiProvider = next
      i += 1
      continue
    }

    if (arg === '--ai-model' && next) {
      flags.aiModel = next
      i += 1
      continue
    }

    if (arg === '--ai-base-url' && next) {
      flags.aiBaseUrl = next
      i += 1
      continue
    }

    if (arg === '--ai-api-key' && next) {
      flags.aiApiKey = next
      i += 1
      continue
    }

    throw new Error(`Unknown argument: ${arg}`)
  }

  return flags
}

function requireRepo(repo: string): void {
  if (!repo) {
    throw new Error('Missing --repo owner/name')
  }
}

function printHelpAndExit(code: number): never {
  console.log(`pr-review-lessons\n
Commands:
  collect --repo owner/name [--output data/pr-review-data.json] [--force-all] [--force-pr 52 --force-pr 53]
  learn   --repo owner/name [--input data/pr-review-data.json] [--output data/pr-review-lessons.json] [--top 20] [--ai-enabled] [--ai-provider gemini|ollama|lmstudio] [--ai-model <id>] [--ai-base-url <url>] [--ai-api-key <key>]
  guide   --repo owner/name [--input data/pr-review-data.json] [--output GEMINI-LESSONS.md] [--top 20] [--ai-enabled] [--ai-provider gemini|ollama|lmstudio] [--ai-model <id>] [--ai-base-url <url>] [--ai-api-key <key>]
`)
  process.exit(code)
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2)
  if (argv[0] === '--help' || argv[0] === '-h' || argv[0] === 'help') {
    printHelpAndExit(0)
  }

  const { args, command } = readCommand(argv)

  if (!command) {
    printHelpAndExit(1)
  }

  const flags = parseFlags(args)

  if (command === 'collect') {
    requireRepo(flags.repo)
    const result = await collectPrData({
      forceAll: flags.forceAll,
      forcePr: flags.forcePr,
      output: flags.output,
      repo: flags.repo,
    })
    console.log(
      JSON.stringify(
        {
          command,
          output: flags.output,
          skipped: result.skipped,
          synced: result.synced,
          totalPrs: result.totalPrs,
        },
        null,
        2,
      ),
    )
    return
  }

  if (command === 'learn') {
    requireRepo(flags.repo)
    if (flags.output === DEFAULT_DATA_FILE) {
      flags.output = DEFAULT_LEARN_FILE
    }

    const result = await runLearn({
      ai: resolveAiConfig(flags),
      input: flags.input,
      output: flags.output,
      repo: flags.repo,
      top: flags.top,
    })

    console.log(
      JSON.stringify(
        {
          command,
          output: flags.output,
          topLessons: result.topLessons.length,
          totalFeedbackItems: result.totalFeedbackItems,
        },
        null,
        2,
      ),
    )
    return
  }

  if (command === 'guide') {
    requireRepo(flags.repo)
    if (flags.output === DEFAULT_DATA_FILE) {
      flags.output = DEFAULT_GUIDE_FILE
    }

    const output = await runGuide({
      ai: resolveAiConfig(flags),
      input: flags.input,
      output: flags.output,
      repo: flags.repo,
      top: flags.top,
    })

    console.log(JSON.stringify({ command, output }, null, 2))
    return
  }

  throw new Error(`Unknown command: ${command}`)
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error)
  console.error(message)
  process.exit(1)
})
