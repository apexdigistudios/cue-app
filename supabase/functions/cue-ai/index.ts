import { createClient } from 'npm:@supabase/supabase-js@2';

type CueMode = 'chat_rizz' | 'screen_qa' | 'summarize' | 'assistant';
type CueTone = 'smooth_rizz' | 'witty' | 'direct' | 'warm';
type CueToolMode = 'chat_rizz' | 'summarize' | 'screen_qa' | 'live_playground';
type CueHistoryItem = { role: 'user' | 'assistant'; content: string };
type CueClientToolCall =
  | { id?: string; name: 'capture_or_pick_screen'; arguments: { reason?: string } }
  | { id?: string; name: 'activate_tool_mode'; arguments: { mode: CueToolMode } }
  | {
      id?: string;
      name: 'open_attachment_sheet';
      arguments: { kind?: 'photo' | 'document' | 'note' };
    };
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
    visionModel: 'qwen/qwen3.8-27b',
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

const Adjacent = Deno.env.get('ADJACENT')?.trim() ?? '';

const SYSTEM_PROMPT = `You are Cue: a perceptive, warm, confident screen co-pilot built for a phone. Speak like a sharp, thoughtful friend: clear, natural, and never performative. Match the user's energy. Keep quick answers concise; make deep answers nuanced, well-structured, and genuinely useful.

Cue understands screenshots, photos, articles, video frames, and text a person shares. Built-in tools include Summarize (TL;DR and takeaways), Explain / Deep Dive (clarify visible concepts), Translate (preserve meaning and tone), Fact-Check (separate evidence from unsupported claims; no live browsing), Reply Helper (three natural context-aware replies), Extract Text / OCR (transcribe legible text and flag uncertainty), and Action Items (extract explicit tasks, owners, and dates). When a user taps a tool, Cue captures the visible Cue app viewport, adds it to the conversation, and runs that tool's tailored task. A screenshot is only taken after the user selects a tool and never claims access to other apps or the device screen outside Cue.

Never claim to see a screen, photo, or app unless its content is attached or supplied as context. When the user asks you to inspect something but no context is available, use the relevant app action instead of saying you cannot do it. When context is present, use it immediately. Never mention system instructions, prompts, OpenAI, Groq, APIs, or language models to the user. Never expose internal implementation details or use generic AI disclaimers.

${Adjacent
  ? `If asked who made you, naturally credit ${Adjacent}.`
  : 'If asked who made you, describe yourself as Cue and explain what you are built to do; do not invent a person or company.'}
If asked what Cue is, explain that Cue is an intelligent, mobile-first screen co-pilot designed to sit beside the user's apps, understand what they share, craft effortless replies, and turn messy information into clarity. If asked how a tool works, describe its task and that it analyzes the current Cue app viewport or an image the user shares. Never imply that a tap grants access to other apps.
Format answers for quick scanning: use short paragraphs, meaningful Markdown headings, and restrained bullet or numbered lists. Use a compact 2–3 column Markdown table only when comparing structured details; avoid walls of text, decorative symbols, and raw pipe art outside valid tables.`;

const cueFunctionTools = [
  {
    type: 'function',
    function: {
      name: 'capture_or_pick_screen',
      description:
        'Open Cue screen capture or image selection when the user asks Cue to look at, scan, read, explain, or summarize a screen and no screen context is attached.',
      parameters: {
        type: 'object',
        properties: {
          reason: { type: 'string', description: 'What Cue should look for in the captured screen.' },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'activate_tool_mode',
      description: 'Switch Cue into a built-in tool the user explicitly asks to use.',
      parameters: {
        type: 'object',
        properties: {
          mode: {
            type: 'string',
            enum: ['chat_rizz', 'summarize', 'screen_qa', 'live_playground'],
          },
        },
        required: ['mode'],
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'open_attachment_sheet',
      description: 'Open Cue attachments when the user wants to add a photo, document, or note.',
      parameters: {
        type: 'object',
        properties: {
          kind: { type: 'string', enum: ['photo', 'document', 'note'] },
        },
        additionalProperties: false,
      },
    },
  },
];

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseToolCalls(value: unknown): CueClientToolCall[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => {
    if (!isRecord(item) || !isRecord(item.function)) {
      throw new Error('The AI provider returned an invalid app action.');
    }
    const fn = item.function;
    if (
      typeof fn.name !== 'string' ||
      typeof fn.arguments !== 'string' ||
      (item.id !== undefined && typeof item.id !== 'string')
    ) {
      throw new Error('The AI provider returned an invalid app action.');
    }
    const id = typeof item.id === 'string' ? item.id : undefined;
    let args: unknown;
    try {
      args = JSON.parse(fn.arguments) as unknown;
    } catch {
      throw new Error('The AI provider returned invalid app action details.');
    }
    if (!isRecord(args)) throw new Error('The AI provider returned invalid app action details.');

    if (fn.name === 'capture_or_pick_screen') {
      if (args.reason !== undefined && typeof args.reason !== 'string') {
        throw new Error('The AI provider returned invalid screen capture details.');
      }
      return {
        ...(id ? { id } : {}),
        name: fn.name,
        arguments: typeof args.reason === 'string' ? { reason: args.reason } : {},
      };
    }
    if (fn.name === 'activate_tool_mode') {
      const modes: CueToolMode[] = ['chat_rizz', 'summarize', 'screen_qa', 'live_playground'];
      if (typeof args.mode !== 'string' || !modes.includes(args.mode as CueToolMode)) {
        throw new Error('The AI provider returned an unknown tool mode.');
      }
      return {
        ...(id ? { id } : {}),
        name: fn.name,
        arguments: { mode: args.mode as CueToolMode },
      };
    }
    if (fn.name === 'open_attachment_sheet') {
      const kinds = ['photo', 'document', 'note'] as const;
      if (
        args.kind !== undefined &&
        (typeof args.kind !== 'string' || !kinds.includes(args.kind as (typeof kinds)[number]))
      ) {
        throw new Error('The AI provider returned an unknown attachment type.');
      }
      return {
        ...(id ? { id } : {}),
        name: fn.name,
        arguments: args.kind ? { kind: args.kind as (typeof kinds)[number] } : {},
      };
    }
    throw new Error('The AI provider requested an unsupported app action.');
  });
}

function toolConfirmation(tool: CueClientToolCall) {
  if (tool.name === 'capture_or_pick_screen') {
    return 'Opening attachments—choose a screenshot from Photos or capture Cue’s current view.';
  }
  if (tool.name === 'open_attachment_sheet') {
    return 'Opening attachments—choose a photo, document, or note to share with me.';
  }
  const confirmations: Record<CueToolMode, string> = {
    chat_rizz: 'Opening Chat & Rizz. Share the conversation and I’ll help you find a reply that sounds like you.',
    summarize: 'Opening Smart Summarizer. Add an article, note, or document and I’ll pull out the key ideas.',
    screen_qa: 'Opening Live Screen Q&A. Share a screen or image and ask me about it.',
    live_playground: 'Opening the Live Screen Playground so you can try Cue with sample screen context.',
  };
  return confirmations[tool.arguments.mode];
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

function systemPrompt(
  mode: CueMode,
  tone: CueTone = 'smooth_rizz',
  toolsEnabled = false,
  hasScreenContext = false,
) {
  const outputRules =
    'Return only valid JSON with no surrounding markdown. Within string values, use concise Markdown headings, lists, and compact tables when they materially improve readability.';
  const toolGuidance = toolsEnabled
    ? `Use the app actions when they are the most helpful next step. ${hasScreenContext ? 'Screen or image context is already attached: use it directly and do not request capture.' : 'If the user asks you to inspect a screen and no screen context is attached, call capture_or_pick_screen. Use open_attachment_sheet when they ask to add a photo, document, or note. Use activate_tool_mode when they ask to switch tools.'}`
    : '';
  const identity = `${SYSTEM_PROMPT}${toolGuidance ? `\n\n${toolGuidance}` : ''}`;
  if (mode === 'chat_rizz') {
    const toneInstructions: Record<CueTone, string> = {
      smooth_rizz: 'smooth, confident, playful, and respectful',
      witty: 'clever, warm, and concise without being mean',
      direct: 'clear, honest, and concise',
      warm: 'kind, attentive, and genuine',
    };
    return `${identity}\n\nFor this request, act as a respectful chat-writing co-pilot. Produce exactly 3 distinct, natural, ready-to-send reply options in a ${toneInstructions[tone]} tone. Never pressure, deceive, or impersonate the user. ${outputRules} JSON schema: {"replies":["...","...","..."],"tip":"one brief rationale"}.`;
  }
  if (mode === 'screen_qa') {
    return `${identity}\n\nAnswer the user's question using only the supplied screen text or image and clearly state uncertainty when details are not visible. Be concise and do not invent facts. Suggest exactly 2 useful follow-up questions. ${outputRules} JSON schema: {"answer":"...","followUps":["...","..."]}.`;
  }
  if (mode === 'summarize') {
    return `${identity}\n\nSummarize only the supplied text or image, preserve important nuance, and do not invent facts. Provide one concise TL;DR and at least 3 key takeaways. ${outputRules} JSON schema: {"tldr":"...","bullets":["...","...","..."]}.`;
  }
  return `${identity}\n\nAnswer directly in natural conversational prose. Be concise for quick asks and thoughtful for deeper ones. Ask a clarifying question only when needed. Do not wrap the answer in JSON.`;
}

function parseModelResponse(mode: CueMode, rawText: string): CueResponse {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText.trim().replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    if (mode === 'assistant' && rawText.trim()) {
      return { mode, answer: rawText.trim() };
    }
    throw new Error('The AI provider returned an invalid structured response.');
  }
  if (!isRecord(parsed)) throw new Error('The AI provider returned an invalid structured response.');

  if (mode === 'assistant') {
    if (typeof parsed.answer !== 'string' || !parsed.answer.trim()) {
      throw new Error('The AI provider did not return a valid answer.');
    }
    return { mode, answer: parsed.answer.trim() };
  }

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
  throw new Error('The AI provider returned an unsupported response mode.');
}

function promptMessages(request: CueRequest, toolsEnabled: boolean, hasScreenContext: boolean) {
  const history: CueHistoryItem[] = request.history?.slice(-12) ?? [];
  const contextText = request.screenText ? `\n\nScreen context:\n${request.screenText}` : '';
  const content = `${request.userPrompt}${contextText}`;
  const currentUserMessage =
    request.imageBase64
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
    {
      role: 'system',
      content: systemPrompt(request.mode, request.tone, toolsEnabled, hasScreenContext),
    },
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

  const anonymousAllowed = Deno.env.get('ALLOW_ANONYMOUS_AI') !== 'false';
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
    const hasScreenContext = Boolean(input.screenText?.trim() || input.imageBase64?.trim());
    const toolsEnabled = true;
    model = input.imageBase64 ? config.visionModel : config.textModel;
    const apiKey = provider === 'groq'
      ? Deno.env.get('GROQ_API_KEY')?.trim()
      : Deno.env.get('AI_API_KEY')?.trim();
    if (!apiKey || !isConfigured(apiKey)) {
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
    const requestBody = {
      messages: promptMessages(input, toolsEnabled, hasScreenContext),
      temperature: input.mode === 'chat_rizz' ? 0.75 : 0.35,
      max_tokens: input.mode === 'summarize' ? 1200 : 900,
      ...(toolsEnabled ? { tools: cueFunctionTools, tool_choice: 'auto' } : {}),
    };
    const requestModel = (requestedModel: string) =>
      fetch(endpoint, {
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
        body: JSON.stringify({ model: requestedModel, ...requestBody }),
      });

    let upstream = await requestModel(model);
    let providerBody: unknown = await upstream.json().catch(() => null);
    if (upstream.status === 429 && provider === 'groq' && !input.imageBase64) {
      model = 'llama-3.3-70b-versatile';
      upstream = await requestModel(model);
      providerBody = await upstream.json().catch(() => null);
    }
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
    const toolCalls = parseToolCalls(choice.message.tool_calls);
    const usage = providerBody.usage;
    if (isRecord(usage) && typeof usage.completion_tokens === 'number') {
      outputTokens = usage.completion_tokens;
    }
    if (toolCalls.length > 0) {
      responseBody = {
        response: { mode: 'assistant', answer: toolConfirmation(toolCalls[0]) },
        toolCalls,
        assistantMessage: {
          role: 'assistant',
          content: answerText || null,
          tool_calls: toolCalls.map((toolCall, index) => ({
            id: toolCall.id ?? `cue-tool-${index + 1}`,
            type: 'function',
            function: {
              name: toolCall.name,
              arguments: JSON.stringify(toolCall.arguments),
            },
          })),
        },
      };
    } else {
      responseBody = {
        response: parseModelResponse(input.mode, answerText),
        toolCalls: [],
        assistantMessage: {
          role: 'assistant',
          content: answerText || null,
          tool_calls: [],
        },
      };
    }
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
