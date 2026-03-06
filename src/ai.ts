import type { ResolvedAiConfig } from './ai-config.ts'
import type { LearnFinding, LearnOutput } from './types.ts'

type GenerateText = (options: {
  model: unknown
  prompt: string
  system: string
  temperature?: number
}) => Promise<{ text: string }>

const dynamicImport = new Function('specifier', 'return import(specifier)') as (specifier: string) => Promise<unknown>

function parseJsonBlock<T>(input: string): T | null {
  try {
    return JSON.parse(input) as T
  } catch {
    const fencedMatch = /```(?:json)?\s*([\s\S]*?)\s*```/.exec(input)
    if (!fencedMatch?.[1]) {
      return null
    }

    try {
      return JSON.parse(fencedMatch[1]) as T
    } catch {
      return null
    }
  }
}

async function loadAiSdk(): Promise<{
  createModel: (config: ResolvedAiConfig) => Promise<unknown>
  generateText: GenerateText
}> {
  try {
    const [aiModuleRaw, googleModuleRaw, openAiModuleRaw] = await Promise.all([
      dynamicImport('ai'),
      dynamicImport('@ai-sdk/google'),
      dynamicImport('@ai-sdk/openai'),
    ])
    const aiModule = aiModuleRaw as Record<string, unknown>
    const googleModule = googleModuleRaw as Record<string, unknown>
    const openAiModule = openAiModuleRaw as Record<string, unknown>

    const generateText = aiModule.generateText as GenerateText
    if (typeof generateText !== 'function') {
      throw new Error('`generateText` is not available from `ai` package.')
    }

    const createOpenAI = openAiModule.createOpenAI as
      | undefined
      | ((options: { apiKey?: string; baseURL?: string }) => (model: string) => unknown)

    const google = googleModule.google as undefined | ((model: string) => unknown)

    const createGoogleGenerativeAI = googleModule.createGoogleGenerativeAI as
      | undefined
      | ((options: { apiKey: string }) => (model: string) => unknown)

    const createModel = async (config: ResolvedAiConfig): Promise<unknown> => {
      if (config.provider === 'gemini') {
        if (createGoogleGenerativeAI) {
          return createGoogleGenerativeAI({ apiKey: config.apiKey })(config.model)
        }

        if (google) {
          process.env.GOOGLE_GENERATIVE_AI_API_KEY = config.apiKey
          return google(config.model)
        }

        throw new Error('Gemini provider support is unavailable from @ai-sdk/google.')
      }

      if (!createOpenAI) {
        throw new Error('OpenAI-compatible provider support is unavailable from @ai-sdk/openai.')
      }

      return createOpenAI({ apiKey: config.apiKey, baseURL: config.baseUrl })(config.model)
    }

    return { createModel, generateText }
  } catch {
    throw new Error(
      'AI dependencies are not installed. Install optional packages: bun add ai @ai-sdk/google @ai-sdk/openai',
    )
  }
}

function normalizeLessons(lessons: string[], fallback: LearnFinding[]): LearnFinding[] {
  return fallback.map((entry, index) => {
    const candidate = lessons[index]?.trim()
    if (!candidate) {
      return entry
    }

    return { ...entry, lesson: candidate }
  })
}

export async function enhanceLessonsWithAi(learned: LearnOutput, config: ResolvedAiConfig): Promise<LearnOutput> {
  const { createModel, generateText } = await loadAiSdk()
  const model = await createModel(config)

  const response = await generateText({
    model,
    prompt: [
      'Rewrite the following recurring coding lessons to be concise, imperative, and broadly reusable.',
      'Return strict JSON with shape: {"lessons": string[]}.',
      'Do not change ordering and do not add or remove entries.',
      JSON.stringify(learned.topLessons.map((entry) => entry.lesson)),
    ].join('\n\n'),
    system:
      'You transform reviewer feedback into clear, reusable coding rules. Output JSON only. No markdown or commentary.',
    temperature: 0,
  })

  const parsed = parseJsonBlock<{ lessons: string[] }>(response.text)
  if (!parsed?.lessons || !Array.isArray(parsed.lessons)) {
    throw new Error('AI returned an invalid lessons payload.')
  }

  return {
    ...learned,
    topLessons: normalizeLessons(parsed.lessons, learned.topLessons),
  }
}

export async function buildGuideWithAi(learned: LearnOutput, config: ResolvedAiConfig): Promise<string> {
  const { createModel, generateText } = await loadAiSdk()
  const model = await createModel(config)

  const response = await generateText({
    model,
    prompt: [
      'Create a practical markdown guide from this PR review lessons dataset.',
      'Required sections: Why this exists, Reviewer activity, Recurring lessons, Practical pre-review checklist.',
      'Use the lesson frequency counts and examples.',
      'Do not invent data. Keep it concise and action-oriented.',
      JSON.stringify(learned),
    ].join('\n\n'),
    system: 'You write concise engineering playbooks in markdown. Output markdown only.',
    temperature: 0,
  })

  return response.text.trim()
}
