# pr-review-lessons

Collect PR review history from GitHub and turn recurring feedback into practical lessons for agents.

## What it does

1. **collect** — sync PR metadata + issue comments + reviews + review threads for a repo
2. **learn** — extract recurring actionable lessons from all reviewer feedback
3. **guide** — generate a markdown guide (default `REVIEW-LESSONS.md`) agents can follow

The data store is incremental-safe and keyed by PR id (`pr-52` style):

```json
{
  "repo": "owner/name",
  "prs": {
    "pr-52": {
      "number": 52,
      "title": "...",
      "state": "OPEN",
      "updatedAt": "...",
      "syncedAt": "...",
      "comments": [],
      "reviews": [],
      "threads": []
    }
  }
}
```

## Requirements

- Bun
- GitHub CLI (`gh`) authenticated (`gh auth status`)

## Install

```bash
bun install
```

## CLI usage

```bash
bun run build
bun run dist/cli.mjs --help
```

### Collect

```bash
bun run src/cli.ts collect --repo openclaw/openclaw
```

Options:

- `--output <path>` (default: `data/pr-review-data.json`)
- `--force-all`
- `--force-pr <number>` (repeatable)

Sync behavior:

- Default: skip already-synced PRs when `updatedAt` did not change
- Re-sync all with `--force-all`
- Re-sync selected PRs with repeated `--force-pr`

### Learn

```bash
bun run src/cli.ts learn \
  --repo openclaw/openclaw \
  --input data/pr-review-data.json \
  --output data/pr-review-lessons.json
```

Options:

- `--top <n>` number of top recurring lessons (default: `20`)
- `--ai-enabled` enable optional AI enhancement
- `--ai-provider <gemini|ollama|lmstudio>` AI provider (default when enabled: `gemini`)
- `--ai-model <id>` model id override
- `--ai-base-url <url>` provider base URL (default: Ollama `http://127.0.0.1:11434/v1`, LM Studio `http://127.0.0.1:1234/v1`)
- `--ai-api-key <key>` API key override

Without AI flags/env vars, `learn` uses the existing deterministic extraction path.

### Guide

```bash
bun run src/cli.ts guide \
  --repo openclaw/openclaw \
  --input data/pr-review-data.json \
  --output REVIEW-LESSONS.md
```

Options:

- `--top <n>` number of lessons to include (default: `20`)
- `--ai-enabled` enable optional AI enhancement
- `--ai-provider <gemini|ollama|lmstudio>` AI provider (default when enabled: `gemini`)
- `--ai-model <id>` model id override
- `--ai-base-url <url>` provider base URL (default: Ollama `http://127.0.0.1:11434/v1`, LM Studio `http://127.0.0.1:1234/v1`)
- `--ai-api-key <key>` API key override

Without AI flags/env vars, `guide` uses the existing deterministic markdown generator.

### AI environment variables

- `PR_REVIEW_AI_ENABLED` (`true|false`)
- `PR_REVIEW_AI_PROVIDER` (`gemini|ollama|lmstudio`)
- `PR_REVIEW_AI_MODEL`
- `PR_REVIEW_AI_BASE_URL`
- `PR_REVIEW_AI_API_KEY`

Provider key fallbacks:

- Gemini: `GEMINI_API_KEY`
- Ollama/LM Studio (OpenAI-compatible): `OPENAI_API_KEY` (optional; defaults to `not-needed`)

### Optional AI dependencies

Install optional packages only if you want AI enhancement:

```bash
bun add ai @ai-sdk/google @ai-sdk/openai
```

## Example workflow (openclaw)

```bash
# 1) Collect PR feedback incrementally
bun run src/cli.ts collect --repo openclaw/openclaw

# 2) Generate structured learned lessons
bun run src/cli.ts learn --repo openclaw/openclaw

# 3) Generate practical markdown guide for agents
bun run src/cli.ts guide --repo openclaw/openclaw --output REVIEW-LESSONS.md
```

## AI examples

### Gemini

```bash
GEMINI_API_KEY=your_key \
bun run src/cli.ts guide \
  --repo openclaw/openclaw \
  --ai-enabled \
  --ai-provider gemini \
  --ai-model gemini-2.0-flash
```

### Ollama (local)

```bash
bun run src/cli.ts learn \
  --repo openclaw/openclaw \
  --ai-enabled \
  --ai-provider ollama \
  --ai-model llama3.1 \
  --ai-base-url http://127.0.0.1:11434/v1
```

### LM Studio (local)

```bash
bun run src/cli.ts guide \
  --repo openclaw/openclaw \
  --ai-enabled \
  --ai-provider lmstudio \
  --ai-model qwen2.5-coder-7b-instruct \
  --ai-base-url http://127.0.0.1:1234/v1
```

## Scripts

- `bun run build`
- `bun run lint:fix`
- `bun run check-types`
- `bun test`
