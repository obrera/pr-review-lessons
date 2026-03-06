export type PrState = 'OPEN' | 'MERGED' | 'CLOSED'

export type GhIssueComment = {
  author: string
  body: string
  createdAt: string
  id: number
  url: string
}

export type GhReview = {
  author: string
  body: string
  createdAt: string
  id: number
  state: string
  submittedAt: string | null
  url: string
}

export type GhReviewThreadComment = {
  author: string
  body: string
  createdAt: string
  id: string
  path: string | null
  url: string
}

export type GhReviewThread = {
  comments: GhReviewThreadComment[]
  id: string
  isResolved: boolean
  isOutdated: boolean
  path: string | null
}

export type PrEntry = {
  comments: GhIssueComment[]
  number: number
  reviews: GhReview[]
  state: PrState
  syncedAt: string
  threads: GhReviewThread[]
  title: string
  updatedAt: string
}

export type PrReviewStore = {
  prs: Record<string, PrEntry>
  repo: string
}

export type LearnFinding = {
  count: number
  examples: string[]
  lesson: string
}

export type LearnOutput = {
  generatedAt: string
  repo: string
  reviewerStats: Array<{ author: string; comments: number }>
  totalFeedbackItems: number
  topLessons: LearnFinding[]
}
