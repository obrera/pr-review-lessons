export type AiProvider = 'gemini' | 'ollama' | 'lmstudio'

export type AiFlagInput = {
  aiApiKey?: string
  aiBaseUrl?: string
  aiEnabled: boolean
  aiModel?: string
  aiProvider?: string
}

export type ResolvedAiConfig = {
  apiKey: string
  baseUrl?: string
  model: string
  provider: AiProvider
}

const PROVIDERS: AiProvider[] = ['gemini', 'ollama', 'lmstudio']

function readBool(value: string | undefined): boolean {
  if (!value) {
    return false
  }

  const normalized = value.trim().toLowerCase()
  return normalized === '1' || normalized === 'true' || normalized === 'yes' || normalized === 'on'
}

function hasValue(value: string | undefined): boolean {
  return Boolean(value?.trim())
}

function normalizeProvider(provider: string): AiProvider {
  const normalized = provider.trim().toLowerCase()
  if (PROVIDERS.includes(normalized as AiProvider)) {
    return normalized as AiProvider
  }

  throw new Error(`Invalid AI provider: ${provider}. Expected one of: ${PROVIDERS.join(', ')}`)
}

function defaultModel(provider: AiProvider): string {
  if (provider === 'gemini') {
    return 'gemini-2.0-flash'
  }

  if (provider === 'ollama') {
    return 'llama3.1'
  }

  return 'qwen2.5-coder-7b-instruct'
}

function defaultBaseUrl(provider: AiProvider): string | undefined {
  if (provider === 'ollama') {
    return 'http://127.0.0.1:11434/v1'
  }

  if (provider === 'lmstudio') {
    return 'http://127.0.0.1:1234/v1'
  }

  return undefined
}

function validateUrl(urlValue: string): string {
  try {
    // Validate base URL early for clearer CLI errors.
    new URL(urlValue)
    return urlValue
  } catch {
    throw new Error(`Invalid AI base URL: ${urlValue}`)
  }
}

export function resolveAiConfig(flags: AiFlagInput, env: NodeJS.ProcessEnv = process.env): ResolvedAiConfig | null {
  const envEnabled = readBool(env.PR_REVIEW_AI_ENABLED)

  const providerInput = flags.aiProvider ?? env.PR_REVIEW_AI_PROVIDER
  const modelInput = flags.aiModel ?? env.PR_REVIEW_AI_MODEL
  const baseUrlInput = flags.aiBaseUrl ?? env.PR_REVIEW_AI_BASE_URL
  const apiKeyInput = flags.aiApiKey ?? env.PR_REVIEW_AI_API_KEY

  const explicitlyConfigured =
    flags.aiEnabled ||
    envEnabled ||
    hasValue(providerInput) ||
    hasValue(modelInput) ||
    hasValue(baseUrlInput) ||
    hasValue(apiKeyInput)

  if (!explicitlyConfigured) {
    return null
  }

  const provider = normalizeProvider(providerInput ?? 'gemini')
  const model = modelInput?.trim() || defaultModel(provider)

  const baseUrl = (baseUrlInput?.trim() || defaultBaseUrl(provider)) ?? undefined
  const validatedBaseUrl = baseUrl ? validateUrl(baseUrl) : undefined

  const geminiApiKey = apiKeyInput?.trim() || env.GEMINI_API_KEY?.trim()
  const openAiCompatibleApiKey = apiKeyInput?.trim() || env.OPENAI_API_KEY?.trim() || 'not-needed'

  if (provider === 'gemini') {
    if (!geminiApiKey) {
      throw new Error(
        'Gemini AI provider requires an API key. Set --ai-api-key, PR_REVIEW_AI_API_KEY, or GEMINI_API_KEY.',
      )
    }

    return {
      apiKey: geminiApiKey,
      baseUrl: validatedBaseUrl,
      model,
      provider,
    }
  }

  return {
    apiKey: openAiCompatibleApiKey,
    baseUrl: validatedBaseUrl,
    model,
    provider,
  }
}
