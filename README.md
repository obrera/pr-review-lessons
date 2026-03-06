# pr-review-lessons

Collect PR review history from GitHub and turn recurring feedback into practical lessons for agents.

## What it does

1. **collect** — sync PR metadata + issue comments + reviews + review threads for a repo
2. **learn** — extract recurring actionable lessons from all reviewer feedback
3. **guide** — generate a markdown guide (default `GEMINI-LESSONS.md`) agents can follow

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
bun run src/cli.ts collect --repo tokengator/tokengator-admin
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
  --repo tokengator/tokengator-admin \
  --input data/pr-review-data.json \
  --output data/pr-review-lessons.json
```

Options:

- `--top <n>` number of top recurring lessons (default: `20`)

### Guide

```bash
bun run src/cli.ts guide \
  --repo tokengator/tokengator-admin \
  --input data/pr-review-data.json \
  --output GEMINI-LESSONS.md
```

Options:

- `--top <n>` number of lessons to include (default: `20`)

## Example workflow (tokengator-admin)

```bash
# 1) Collect PR feedback incrementally
bun run src/cli.ts collect --repo tokengator/tokengator-admin

# 2) Generate structured learned lessons
bun run src/cli.ts learn --repo tokengator/tokengator-admin

# 3) Generate practical markdown guide for agents
bun run src/cli.ts guide --repo tokengator/tokengator-admin --output GEMINI-LESSONS.md
```

## Scripts

- `bun run build`
- `bun run lint:fix`
- `bun run check-types`
- `bun test`
