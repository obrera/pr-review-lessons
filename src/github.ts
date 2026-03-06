import { inspect } from 'node:util'
import type { GhIssueComment, GhReview, GhReviewThread, PrState } from './types.ts'

type GhPull = {
  merged_at: string | null
  number: number
  state: 'open' | 'closed'
  title: string
  updated_at: string
}

type RepoParts = {
  name: string
  owner: string
}

function parseRepo(repo: string): RepoParts {
  const [owner, name] = repo.split('/')
  if (!owner || !name) {
    throw new Error(`Invalid repo value "${repo}". Expected owner/name.`)
  }

  return { name, owner }
}

function runGh(args: string[]): string {
  const proc = Bun.spawnSync({
    cmd: ['gh', ...args],
    stderr: 'pipe',
    stdout: 'pipe',
  })

  const stderr = new TextDecoder().decode(proc.stderr)
  const stdout = new TextDecoder().decode(proc.stdout)

  if (proc.exitCode !== 0) {
    throw new Error(`gh command failed: gh ${args.join(' ')}\n${stderr.trim()}`)
  }

  if (!stdout.trim()) {
    throw new Error(`gh command returned empty output: ${inspect(args)}`)
  }

  return stdout
}

function parseJson<T>(raw: string): T {
  return JSON.parse(raw) as T
}

async function fetchAllPages<T>(path: string): Promise<T[]> {
  const output: T[] = []
  for (let page = 1; ; page += 1) {
    const raw = runGh(['api', `${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`])
    const items = parseJson<T[]>(raw)
    output.push(...items)

    if (items.length < 100) {
      break
    }
  }

  return output
}

export async function fetchPulls(
  repo: string,
): Promise<Array<{ number: number; state: PrState; title: string; updatedAt: string }>> {
  const pulls = await fetchAllPages<GhPull>(`repos/${repo}/pulls?state=all&sort=updated&direction=desc`)

  return pulls.map((pull) => ({
    number: pull.number,
    state: toPrState(pull.state, pull.merged_at),
    title: pull.title,
    updatedAt: pull.updated_at,
  }))
}

function toPrState(state: GhPull['state'], mergedAt: string | null): PrState {
  if (state === 'open') {
    return 'OPEN'
  }

  return mergedAt ? 'MERGED' : 'CLOSED'
}

export async function fetchIssueComments(repo: string, number: number): Promise<GhIssueComment[]> {
  const comments = await fetchAllPages<{
    body: string | null
    created_at: string
    html_url: string
    id: number
    user: { login: string } | null
  }>(`repos/${repo}/issues/${number}/comments`)

  return comments.map((comment) => ({
    author: comment.user?.login ?? 'unknown',
    body: comment.body ?? '',
    createdAt: comment.created_at,
    id: comment.id,
    url: comment.html_url,
  }))
}

export async function fetchReviews(repo: string, number: number): Promise<GhReview[]> {
  const reviews = await fetchAllPages<{
    body: string | null
    html_url: string
    id: number
    state: string
    submitted_at: string | null
    user: { login: string } | null
  }>(`repos/${repo}/pulls/${number}/reviews`)

  return reviews.map((review) => ({
    author: review.user?.login ?? 'unknown',
    body: review.body ?? '',
    createdAt: review.submitted_at ?? '',
    id: review.id,
    state: review.state,
    submittedAt: review.submitted_at,
    url: review.html_url,
  }))
}

export async function fetchThreads(repo: string, number: number): Promise<GhReviewThread[]> {
  const { name, owner } = parseRepo(repo)
  const query = `query($owner: String!, $name: String!, $number: Int!) {
    repository(owner: $owner, name: $name) {
      pullRequest(number: $number) {
        reviewThreads(first: 100) {
          nodes {
            id
            isResolved
            isOutdated
            path
            comments(first: 100) {
              nodes {
                id
                body
                createdAt
                path
                url
                author {
                  login
                }
              }
            }
          }
        }
      }
    }
  }`

  const raw = runGh([
    'api',
    'graphql',
    '--raw-field',
    `query=${query}`,
    '--raw-field',
    `owner=${owner}`,
    '--raw-field',
    `name=${name}`,
    '--raw-field',
    `number=${number}`,
  ])

  const parsed = parseJson<{
    data?: {
      repository?: {
        pullRequest?: {
          reviewThreads?: {
            nodes?: Array<{
              comments?: {
                nodes?: Array<{
                  author?: { login?: string | null } | null
                  body?: string | null
                  createdAt?: string | null
                  id: string
                  path?: string | null
                  url?: string | null
                }>
              }
              id: string
              isOutdated?: boolean | null
              isResolved?: boolean | null
              path?: string | null
            }>
          }
        }
      }
    }
  }>(raw)

  const nodes = parsed.data?.repository?.pullRequest?.reviewThreads?.nodes ?? []

  return nodes.map((node) => ({
    comments: (node.comments?.nodes ?? []).map((comment) => ({
      author: comment.author?.login ?? 'unknown',
      body: comment.body ?? '',
      createdAt: comment.createdAt ?? '',
      id: comment.id,
      path: comment.path ?? null,
      url: comment.url ?? '',
    })),
    id: node.id,
    isOutdated: node.isOutdated ?? false,
    isResolved: node.isResolved ?? false,
    path: node.path ?? null,
  }))
}
