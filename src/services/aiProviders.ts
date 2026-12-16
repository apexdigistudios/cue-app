import { env, type CueAIProvider } from '@/config/env';
import { CueServiceError } from '@/services/serviceErrors';

export type AIProviderConfig = {
  name: string;
  baseUrl: string;
  apiKey: string;
  textModel: string;
  visionModel: string;
  extraHeaders: Record<string, string>;
};

export type AIChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
  imageBase64?: string;
};

export type AIProviderToolCall = {
  id?: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
};

export type AIProviderAssistantMessage = {
  role: 'assistant';
  content: string | null;
  tool_calls?: AIProviderToolCall[];
};

export type OpenAICompatibleTool = {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: {
      type: 'object';
      properties: Record<string, unknown>;
      required?: string[];
      additionalProperties?: boolean;
    };
  };
};

export type OpenAICompatibleChatPayload = {
  messages: AIChatMessage[];
  imageBase64?: string;
  model: string;
  temperature?: number;
  max_tokens?: number;
  tools?: OpenAICompatibleTool[];
  tool_choice?: 'auto';
};

const GROQ_TEXT_FALLBACK_MODEL = 'llama-3.3-70b-versatile';

export const aiProviderRegistry: Record<Exclude<CueAIProvider, 'custom'>, AIProviderConfig> = {
  groq: {
    name: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1/chat/completions',
    apiKey: env.groqApiKey,
    textModel: env.groqTextModel,
    visionModel: env.groqVisionModel,
    extraHeaders: {},
  },
  openrouter: {
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1/chat/completions',
    apiKey: '',
    textModel: 'openai/gpt-4o-mini',
    visionModel: 'openai/gpt-4o-mini',
    extraHeaders: { 'X-Title': 'Utipal' },
  },
  openai: {
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1/chat/completions',
    apiKey: '',
    textModel: 'gpt-4o-mini',
    visionModel: 'gpt-4o-mini',
    extraHeaders: {},
  },
  mistral: {
    name: 'Mistral',
    baseUrl: 'https://api.mistral.ai/v1/chat/completions',
    apiKey: '',
    textModel: 'mistral-small-latest',
    visionModel: 'pixtral-12b-latest',
    extraHeaders: {},
  },
  together: {
    name: 'Together AI',
    baseUrl: 'https://api.together.xyz/v1/chat/completions',
    apiKey: '',
    textModel: 'meta-llama/Llama-3.3-70B-Instruct-Turbo',
    visionModel: 'meta-llama/Llama-4-Scout-17B-16E-Instruct',
    extraHeaders: {},
  },
};

export function getAIProviderConfig(): AIProviderConfig {
  if (env.aiProvider === 'custom') {
    throw new CueServiceError(
      'provider_not_configured',
      'Configure a custom OpenAI-compatible endpoint in the provider registry before using it.',
    );
  }
  return aiProviderRegistry[env.aiProvider];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function messageContent(value: unknown) {
  if (typeof value === 'string') return value.trim();
  if (Array.isArray(value)) {
    return value
      .filter((part) => isRecord(part) && typeof part.text === 'string')
      .map((part) => (part as { text: string }).text)
      .join('\n')
      .trim();
  }
  return '';
}

function imageDataUrl(imageBase64: string) {
  if (/^data:image\/(?:jpeg|jpg|png|webp|gif);base64,/i.test(imageBase64)) {
    return imageBase64;
  }
  return `data:image/jpeg;base64,${imageBase64}`;
}

function errorMessage(body: unknown) {
  if (isRecord(body) && isRecord(body.error) && typeof body.error.message === 'string') {
    return body.error.message;
  }
  if (isRecord(body) && typeof body.message === 'string') return body.message;
  return '';
}

function parseToolCalls(value: unknown): AIProviderToolCall[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => {
    if (!isRecord(item) || !isRecord(item.function)) {
      throw new CueServiceError('request_failed', 'The AI provider returned an invalid tool call.');
    }
    const fn = item.function;
    if (typeof fn.name !== 'string' || typeof fn.arguments !== 'string') {
      throw new CueServiceError('request_failed', 'The AI provider returned an invalid tool call.');
    }
    return {
      ...(typeof item.id === 'string' ? { id: item.id } : {}),
      type: 'function',
      function: {
        name: fn.name,
        arguments: fn.arguments,
      },
    };
  });
}

export async function callOpenAICompatibleChat(
  config: AIProviderConfig,
  payload: OpenAICompatibleChatPayload,
): Promise<{
  content: string;
  toolCalls?: AIProviderToolCall[];
  assistantMessage?: AIProviderAssistantMessage;
  completionTokens?: number;
}> {
  if (!config.apiKey) {
    throw new CueServiceError(
      'provider_not_configured',
      'Standby: Add your EXPO_PUBLIC_GROQ_API_KEY in .env to activate Utipal.',
    );
  }

  const hasImageContext =
    Boolean(payload.imageBase64) ||
    payload.messages.some((message) => message.role === 'user' && message.imageBase64);
  const lastMessageIndex = payload.messages.length - 1;
  const messages = payload.messages.map((message, index) => {
    const imageBase64 =
      message.imageBase64 ??
      (message.role === 'user' && index === lastMessageIndex ? payload.imageBase64 : undefined);
    if (!imageBase64 || message.role !== 'user') {
      return { role: message.role, content: message.content };
    }
    return {
      role: message.role,
      content: [
        { type: 'text', text: message.content },
        {
          type: 'image_url',
          image_url: { url: imageDataUrl(imageBase64) },
        },
      ],
    };
  });

  let response: Response;
  try {
    response = await fetch(config.baseUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
        ...config.extraHeaders,
      },
      body: JSON.stringify({
        model: payload.model,
        messages,
        ...(payload.temperature !== undefined ? { temperature: payload.temperature } : {}),
        ...(payload.max_tokens !== undefined ? { max_tokens: payload.max_tokens } : {}),
        ...(payload.tools ? { tools: payload.tools } : {}),
        ...(payload.tool_choice ? { tool_choice: payload.tool_choice } : {}),
      }),
    });
  } catch (error) {
    throw new CueServiceError(
      'provider_error',
      error instanceof Error
        ? `Could not connect to ${config.name}: ${error.message}`
        : `Could not connect to ${config.name}. Check your network and try again.`,
    );
  }

  const rawBody = await response.text();
  let body: unknown;
  try {
    body = rawBody ? (JSON.parse(rawBody) as unknown) : null;
  } catch {
    body = null;
  }

  if (!response.ok) {
    if (
      response.status === 429 &&
      config.name === 'Groq' &&
      !hasImageContext &&
      payload.model !== GROQ_TEXT_FALLBACK_MODEL
    ) {
      return callOpenAICompatibleChat(config, {
        ...payload,
        model: GROQ_TEXT_FALLBACK_MODEL,
      });
    }
    const upstreamMessage = errorMessage(body);
    if (response.status === 429) {
      throw new CueServiceError(
        'rate_limited',
        `${config.name} rate limit reached. Wait a moment, then try again.`,
      );
    }
    if (response.status === 401 || response.status === 403) {
      throw new CueServiceError(
        'provider_error',
        `${config.name} rejected the API key. Check your .env configuration.`,
      );
    }
    throw new CueServiceError(
      'provider_error',
      upstreamMessage || `${config.name} request failed (${response.status}).`,
    );
  }

  if (!isRecord(body)) {
    throw new CueServiceError('request_failed', `${config.name} returned invalid JSON.`);
  }
  const choices = body.choices;
  const firstChoice = Array.isArray(choices) ? choices[0] : undefined;
  const message = isRecord(firstChoice) ? firstChoice.message : undefined;
  const content = isRecord(message) ? messageContent(message.content) : '';
  const toolCalls = isRecord(message) ? parseToolCalls(message.tool_calls) : [];
  if (!content && toolCalls.length === 0) {
    throw new CueServiceError('request_failed', `${config.name} returned no response text.`);
  }

  const usage = body.usage;
  return {
    content,
    ...(toolCalls.length > 0 ? { toolCalls } : {}),
    ...(isRecord(message)
      ? {
          assistantMessage: {
            role: 'assistant' as const,
            content: typeof message.content === 'string' ? message.content : content || null,
            ...(toolCalls.length > 0 ? { tool_calls: toolCalls } : {}),
          },
        }
      : {}),
    ...(isRecord(usage) && typeof usage.completion_tokens === 'number'
      ? { completionTokens: usage.completion_tokens }
      : {}),
  };
}
