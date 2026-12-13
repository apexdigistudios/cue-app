import { createClient } from 'npm:@supabase/supabase-js@2';

type CueMode = 'chat_rizz' | 'screen_qa' | 'summarize' | 'assistant';
type CueTone = 'smooth_rizz' | 'witty' | 'direct' | 'warm';
type CueHistoryItem = { role: 'user' | 'assistant'; content: string };
type CueRequest = {
  mode: CueMode;
  userPrompt: string;
  screenText?: string;
  imageBase64?: string;
  tone?: CueTone;
  history?: CueHistoryItem[];
};
type CueResponse =
  | { mode: 'chat_rizz'; replies: string[]; tip: string }
  | { mode: 'screen_qa'; answer: string; followUps: string[] }
  | { mode: 'assistant'; answer: string }
  | { mode: 'summarize'; tldr: string; bullets: string[] };
type ProviderId = 'groq' | 'openrouter' | 'openai' | 'mistral' | 'together' | 'custom';

type ProviderConfig = {
  baseUrl: string;
  textModel: string;
  visionModel: string;
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, apikey, x-client-info, content-type, x-retry-count, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version, traceparent, tracestate, baggage',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const providers: Record<Exclude<ProviderId, 'custom'>, ProviderConfig> = {
  groq: {
    baseUrl: 'https://api.groq.com/openai/v1',
    textModel: 'openai/gpt-oss-120b',
    visionModel: 'meta-llama/llama-4-scout-17b-16e-instruct',
  },
  openrouter: {
    baseUrl: 'https://openrouter.ai/api/v1',
    textModel: 'openai/gpt-4o-mini',
    visionModel: 'openai/gpt-4o-mini',
  },
  openai: {
    baseUrl: 'https://api.openai.com/v1',
    textModel: 'gpt-4o-mini',
    visionModel: 'gpt-4o-mini',
  },
  mistral: {
    baseUrl: 'https://api.mistral.ai/v1',
    textModel: 'mistral-small-latest',
    visionModel: 'pixtral-12b-latest',
  },
  together: {
    baseUrl: 'https://api.together.xyz/v1',
    textModel: 'meta-llama/Llama-3.3-70B-Instruct-Turbo',
    visionModel: 'meta-llama/Llama-4-Scout-17B-16E-Instruct',
  },
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isConfigured(value: string | undefined) {
  const normalized = value?.trim() ?? '';
  return Boolean(normalized) && !/^(your[_-]|change[_-]?me|placeholder|<)/i.test(normalized);
}

function parseRequest(value: unknown): CueRequest | null {
  if (!isRecord(value)) return null;
  const { mode, userPrompt, screenText, imageBase64, tone, history } = value;
  const validModes: CueMode[] = ['chat_rizz', 'screen_qa', 'summarize', 'assistant'];
  const validTones: CueTone[] = ['smooth_rizz', 'witty', 'direct', 'warm'];
  if (
    typeof mode !== 'string' ||
    !validModes.includes(mode as CueMode) ||
    typeof userPrompt !== 'string' ||
    !userPrompt.trim() ||
    userPrompt.length > 8000 ||
    (screenText !== undefined && typeof screenText !== 'string') ||
    (typeof screenText === 'string' && screenText.length > 16000) ||
    (imageBase64 !== undefined && typeof imageBase64 !== 'string') ||
    (typeof imageBase64 === 'string' && imageBase64.length > 9_000_000) ||
    (tone !== undefined && (typeof tone !== 'string' || !validTones.includes(tone as CueTone))) ||
    (history !== undefined &&
      (!Array.isArray(history) ||
        history.length > 12 ||
        history.some(
          (item) =>
            !isRecord(item) ||
            (item.role !== 'user' && item.role !== 'assistant') ||
            typeof item.content !== 'string' ||
            item.content.length > 4000,
        )))
  ) {
    return null;
  }
  return {
    mode: mode as CueMode,
    userPrompt: userPrompt.trim(),
    ...(typeof screenText === 'string' ? { screenText } : {}),
    ...(typeof imageBase64 === 'string' ? { imageBase64 } : {}),
    ...(typeof tone === 'string' ? { tone: tone as CueTone } : {}),
    ...(Array.isArray(history) ? { history: history as CueHistoryItem[] } : {}),
  };
}

function providerConfig(provider: ProviderId): ProviderConfig {
  const configuredBaseUrl = Deno.env.get('AI_BASE_URL')?.trim();
  const configuredModel = Deno.env.get('AI_MODEL')?.trim();
  if (provider === 'custom') {
    if (!configuredBaseUrl || !configuredModel) {
      throw Object.assign(new Error('Connect API Keys in .env to go live.'), {
        code: 'provider_not_configured',
        status: 503,
      });
    }
    return {
      baseUrl: configuredBaseUrl,
      textModel: configuredModel,
      visionModel: Deno.env.get('AI_VISION_MODEL')?.trim() || configuredModel,
    };
  }
  const defaults = providers[provider];
  return {
    baseUrl: configuredBaseUrl || defaults.baseUrl,
    textModel: configuredModel || defaults.textModel,
    visionModel: Deno.env.get('AI_VISION_MODEL')?.trim() || defaults.visionModel,
  };
}

function systemPrompt(mode: CueMode, tone: CueTone = 'smooth_rizz') {
  const outputRules = 'Return only valid JSON with no markdown or extra text.';
  if (mode === 'chat_rizz') {
    const toneInstructions: Record<CueTone, string> = {
      smooth_rizz: 'smooth, confident, playful, and respectful',
      witty: 'clever, warm, and concise without being mean',
      direct: 'clear, honest, and concise',
      warm: 'kind, attentive, and genuine',
    };
    return `You are Cue, a respectful chat-writing co-pilot. Produce exactly 3 distinct, natural, ready-to-send reply options in a ${toneInstructions[tone]} tone. Never pressure, deceive, or impersonate the user. ${outputRules} JSON schema: {"replies":["...","...","..."],"tip":"one brief rationale"}.`;
  }
  if (mode === 'screen_qa') {
    return `You are Cue, a screen-aware assistant. Answer the user's question using only the supplied screen text or image and clearly state uncertainty when details are not visible. Be concise and do not invent facts. Suggest exactly 2 useful follow-up questions. ${outputRules} JSON schema: {"answer":"...","followUps":["...","..."]}.`;
  }
  if (mode === 'summarize') {
    return `You are Cue, a careful reading assistant. Summarize only the supplied text, preserve important nuance, and do not invent facts. Provide one concise TL;DR and at least 3 key takeaways. ${outputRules} JSON schema: {"tldr":"...","bullets":["...","...","..."]}.`;
  }
  return `You are Cue, a helpful, concise, honest assistant. Answer directly, ask a clarifying question only when needed, and do not claim access to information not provided. ${outputRules} JSON schema: {"answer":"..."}.`;
}

function parseModelResponse(mode: CueMode, rawText: string): CueResponse {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText.trim().replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    throw new Error('The AI provider returned an invalid structured response.');
  }
  if (!isRecord(parsed)) throw new Error('The AI provider returned an invalid structured response.');

  if (mode === 'chat_rizz') {
    const replies = parsed.replies;
    if (
      !Array.isArray(replies) ||
      replies.length !== 3 ||
      replies.some((reply) => typeof reply !== 'string' || !reply.trim()) ||
      typeof parsed.tip !== 'string' ||
      !parsed.tip.trim()
    ) {
      throw new Error('The AI provider did not return three valid replies.');
    }
    return {
      mode,
      replies: replies.map((reply) => (reply as string).trim()),
      tip: parsed.tip.trim(),
    };
  }
  if (mode === 'screen_qa') {
    if (
      typeof parsed.answer !== 'string' ||
      !parsed.answer.trim() ||
      !Array.isArray(parsed.followUps) ||
      parsed.followUps.length !== 2 ||
      parsed.followUps.some((item) => typeof item !== 'string' || !item.trim())
    ) {
      throw new Error('The AI provider did not return a valid screen answer.');
    }
    return {
      mode,
      answer: parsed.answer.trim(),
      followUps: parsed.followUps.map((item) => (item as string).trim()),
    };
  }
  if (mode === 'summarize') {
    if (
      typeof parsed.tldr !== 'string' ||
      !parsed.tldr.trim() ||
      !Array.isArray(parsed.bullets) ||
      parsed.bullets.length < 3 ||
      parsed.bullets.some((item) => typeof item !== 'string' || !item.trim())
    ) {
      throw new Error('The AI provider did not return a valid summary.');
    }
    return {
      mode,
      tldr: parsed.tldr.trim(),
      bullets: parsed.bullets.map((item) => (item as string).trim()),
    };
  }
  if (typeof parsed.answer !== 'string' || !parsed.answer.trim()) {
    throw new Error('The AI provider did not return a valid answer.');
  }
  return { mode, answer: parsed.answer.trim() };
}

function promptMessages(request: CueRequest, imageModel: boolean) {
  const history: CueHistoryItem[] = request.history?.slice(-12) ?? [];
  const contextText = request.screenText ? `\n\nScreen context:\n${request.screenText}` : '';
  const content = `${request.userPrompt}${contextText}`;
  const currentUserMessage =
    request.mode === 'screen_qa' && request.imageBase64 && imageModel
      ? {
          role: 'user',
          content: [
            { type: 'text', text: content },
            {
              type: 'image_url',
              image_url: {
                url: request.imageBase64.startsWith('data:image/')
                  ? request.imageBase64
                  : `data:image/jpeg;base64,${request.imageBase64}`,
              },
            },
          ],
        }
      : { role: 'user', content };
  return [
    { role: 'system', content: systemPrompt(request.mode, request.tone) },
    ...history.map(({ role, content: itemContent }) => ({ role, content: itemContent })),
    currentUserMessage,
  ];
}

function getProviderId(): ProviderId {
  const value = (Deno.env.get('AI_PROVIDER')?.trim().toLowerCase() || 'groq') as ProviderId;
  if (value === 'custom' || Object.prototype.hasOwnProperty.call(providers, value)) return value;
  throw new Error('AI_PROVIDER must be groq, openrouter, openai, mistral, together, or custom.');
}

async function writeUsageLog(values: {
  userId: string | null;
  mode: CueMode;
  provider: string;
  model: string | null;
  inputCharacters: number;
  outputTokens: number | null;
  latencyMs: number;
  status: 'success' | 'error';
  errorCode: string | null;
}) {
  const url = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceRoleKey) {
    console.error('AI usage logging is unavailable: Supabase service credentials are missing.');
    return;
  }
  try {
    const admin = createClient(url, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error } = await admin.from('ai_usage_logs').insert({
      user_id: values.userId,
      mode: values.mode,
      provider: values.provider,
      model: values.model,
      input_characters: values.inputCharacters,
      output_tokens: values.outputTokens,
      latency_ms: values.latencyMs,
      status: values.status,
      error_code: values.errorCode,
    });
    if (error) console.error('Could not write Cue AI usage metadata.', error.message);
  } catch (error) {
    console.error(
      'Could not write Cue AI usage metadata.',
      error instanceof Error ? error.message : 'Unknown logging error.',
    );
  }
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return jsonResponse({ code: 'method_not_allowed', message: 'Use POST.' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!supabaseUrl || !supabaseAnonKey) {
    return jsonResponse({ code: 'configuration_missing', message: 'Supabase function configuration is incomplete.' }, 503);
  }

  const authHeader = request.headers.get('authorization') ?? '';
  const bearerToken = authHeader.match(/^Bearer\s+(.+)$/i)?.[1];
  let userId: string | null = null;
  if (bearerToken) {
    const authClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${bearerToken}` } },
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await authClient.auth.getUser(bearerToken);
    if (!error && data.user) userId = data.user.id;
  }

  const anonymousAllowed = Deno.env.get('ALLOW_ANONYMOUS_AI') === 'true';
  if (!userId && !anonymousAllowed) {
    return jsonResponse(
      { code: 'authentication_required', message: 'Sign in or continue as guest to use Cue.' },
      401,
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonResponse({ code: 'invalid_request', message: 'Request body must be valid JSON.' }, 400);
  }
  const input = parseRequest(rawBody);
  if (!input) {
    return jsonResponse({ code: 'invalid_request', message: 'Cue received an invalid request.' }, 400);
  }
  if (
    input.mode === 'screen_qa' &&
    !input.screenText?.trim() &&
    !input.imageBase64?.trim()
  ) {
    return jsonResponse(
      { code: 'invalid_request', message: 'Screen Q&A needs screen text or an image.' },
      400,
    );
  }

  let provider: ProviderId = 'groq';
  let model: string | null = null;
  const inputCharacters =
    input.userPrompt.length +
    (input.screenText?.length ?? 0) +
    (input.history?.reduce((sum, item) => sum + item.content.length, 0) ?? 0);
  let outputTokens: number | null = null;
  let status: 'success' | 'error' = 'error';
  let errorCode: string | null = null;
  let responseStatus = 200;
  let responseBody: unknown;
  const startedAt = Date.now();

  try {
    provider = getProviderId();
    const config = providerConfig(provider);
    model =
      input.imageBase64 && input.mode === 'screen_qa'
        ? config.visionModel
        : config.textModel;
    const configuredKey = Deno.env.get('AI_API_KEY')?.trim();
    const configuredGroqKey = Deno.env.get('GROQ_API_KEY')?.trim();
    const apiKey = isConfigured(configuredKey)
      ? configuredKey
      : provider === 'groq' && isConfigured(configuredGroqKey)
        ? configuredGroqKey
        : undefined;
    if (!apiKey) {
      throw Object.assign(new Error('Connect API Keys in .env to go live.'), {
        code: 'provider_not_configured',
        status: 503,
      });
    }
    if (input.imageBase64 && !input.imageBase64.startsWith('data:image/') && !/^[A-Za-z0-9+/]+=*$/.test(input.imageBase64)) {
      throw Object.assign(new Error('Image data must be base64 encoded.'), {
        code: 'invalid_request',
        status: 400,
      });
    }

    const normalizedBaseUrl = config.baseUrl.replace(/\/+$/, '');
    const endpoint = normalizedBaseUrl.endsWith('/chat/completions')
      ? normalizedBaseUrl
      : `${normalizedBaseUrl}/chat/completions`;
    const isOpenRouter = provider === 'openrouter';
    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        ...(isOpenRouter
          ? {
              'HTTP-Referer': Deno.env.get('APP_PUBLIC_URL') || 'https://cue.app',
              'X-Title': 'Cue',
            }
          : {}),
      },
      body: JSON.stringify({
        model,
        messages: promptMessages(input, Boolean(input.imageBase64)),
        temperature: input.mode === 'chat_rizz' ? 0.75 : 0.35,
        max_tokens: input.mode === 'summarize' ? 1200 : 900,
      }),
    });
    const providerBody: unknown = await upstream.json().catch(() => null);
    if (!upstream.ok) {
      const errorText =
        isRecord(providerBody) &&
        isRecord(providerBody.error) &&
        typeof providerBody.error.message === 'string'
          ? providerBody.error.message
          : `AI provider request failed (${upstream.status}).`;
      if (upstream.status === 429) {
        throw Object.assign(
          new Error(`${provider} rate limit reached. Wait a moment, then try again.`),
          { code: 'rate_limited', status: 429 },
        );
      }
      if (upstream.status === 401 || upstream.status === 403) {
        throw Object.assign(
          new Error(`${provider} rejected its API key. Check the server-side provider secret.`),
          { code: 'ai_provider_error', status: 502 },
        );
      }
      throw Object.assign(new Error(errorText), {
        code: 'ai_provider_error',
        status: 502,
      });
    }
    if (!isRecord(providerBody) || !Array.isArray(providerBody.choices)) {
      throw Object.assign(new Error('AI provider returned an invalid response.'), {
        code: 'invalid_ai_response',
        status: 502,
      });
    }
    const choice = providerBody.choices[0];
    if (!isRecord(choice) || !isRecord(choice.message)) {
      throw Object.assign(new Error('AI provider returned no response content.'), {
        code: 'invalid_ai_response',
        status: 502,
      });
    }
    const rawContent = choice.message.content;
    const answerText =
      typeof rawContent === 'string'
        ? rawContent
        : Array.isArray(rawContent)
          ? rawContent
              .filter((part) => isRecord(part) && typeof part.text === 'string')
              .map((part) => (part as { text: string }).text)
              .join('\n')
          : '';
    const usage = providerBody.usage;
    if (isRecord(usage) && typeof usage.completion_tokens === 'number') {
      outputTokens = usage.completion_tokens;
    }
    responseBody = parseModelResponse(input.mode, answerText);
    status = 'success';
  } catch (error) {
    errorCode =
      isRecord(error) && typeof error.code === 'string' ? error.code : 'ai_provider_error';
    responseStatus =
      isRecord(error) && typeof error.status === 'number' ? error.status : 502;
    const message = error instanceof Error ? error.message : 'Cue could not complete this request.';
    responseBody = { code: errorCode, message };
  } finally {
    await writeUsageLog({
      userId,
      mode: input.mode,
      provider,
      model,
      inputCharacters,
      outputTokens,
      latencyMs: Date.now() - startedAt,
      status,
      errorCode,
    });
  }

  return jsonResponse(responseBody, responseStatus);
});
