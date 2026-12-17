import { type FunctionsError } from '@supabase/supabase-js';

import { Adjacent, env } from '@/config/env';
import {
  callOpenAICompatibleChat,
  getAIProviderConfig,
  type AIChatMessage,
  type AIProviderAssistantMessage,
  type OpenAICompatibleTool,
} from '@/services/aiProviders';
import { createLocalConversationId } from '@/services/chatHistory';
import { CueServiceError, type CueServiceErrorCode } from '@/services/serviceErrors';
import { getSupabaseClient } from '@/services/supabase';

export type CueMode = 'chat_rizz' | 'screen_qa' | 'summarize' | 'assistant';
export type CueTone = 'smooth_rizz' | 'witty' | 'direct' | 'warm';
export type CueHistoryItem = {
  role: 'user' | 'assistant';
  content: string;
  hasImage?: boolean;
  imageBase64?: string;
};
export type CueToolMode = 'chat_rizz' | 'summarize' | 'screen_qa' | 'live_playground';
export type CueClientToolCall =
  | { name: 'capture_or_pick_screen'; arguments: { reason?: string } }
  | { name: 'activate_tool_mode'; arguments: { mode: CueToolMode } }
  | {
      name: 'open_attachment_sheet';
      arguments: { kind?: 'photo' | 'document' | 'note' };
    };

export type CueRequest = {
  mode: CueMode;
  userPrompt: string;
  screenText?: string;
  imageBase64?: string;
  tone?: CueTone;
  conversationId?: string;
  clientMessageId?: string;
  replaceFromMessageId?: string;
  history?: CueHistoryItem[];
};

export type CueResponse =
  | { mode: 'chat_rizz'; replies: string[]; tip: string }
  | { mode: 'screen_qa'; answer: string; followUps: string[] }
  | { mode: 'assistant'; answer: string }
  | { mode: 'summarize'; tldr: string; bullets: string[] };

export type CueAIResult = {
  response: CueResponse;
  toolCalls: CueClientToolCall[];
  assistantMessage?: AIProviderAssistantMessage;
  conversationId?: string;
  persistenceWarning?: string;
};

function requestContent(request: CueRequest) {
  return request.screenText
    ? `${request.userPrompt}\n\nShared screen context:\n${request.screenText}`
    : request.userPrompt;
}

function responseContent(response: CueResponse) {
  if (response.mode === 'chat_rizz') {
    return `${response.replies.map((reply, index) => `${index + 1}. ${reply}`).join('\n')}\n\n${response.tip}`;
  }
  if (response.mode === 'summarize') {
    return `## TL;DR\n${response.tldr}\n\n## Key takeaways\n${response.bullets
      .map((item) => `- ${item}`)
      .join('\n')}`;
  }
  return response.answer;
}

export const SYSTEM_PROMPT = `You are Utipal (Utility Pal): a perceptive, warm, confident screen co-pilot built for a phone. Your public identity is always Utipal; never use a different name for yourself. Speak like a sharp, thoughtful friend: clear, natural, and never performative. Match the user's energy. Keep quick answers concise; make deep answers nuanced, well-structured, and genuinely useful.

Utipal understands screenshots, photos, articles, video frames, and text a person shares. Built-in tools include Summarize (TL;DR and takeaways), Explain / Deep Dive (clarify visible concepts), Translate (preserve meaning and tone), Fact-Check (separate evidence from unsupported claims; no live browsing), Reply Helper (three natural context-aware replies), Extract Text / OCR (transcribe legible text and flag uncertainty), and Action Items (extract explicit tasks, owners, and dates). In the Playground, the right-edge Edge Pill opens a radial tool arc. When the user selects a tool, Utipal hides its overlay, captures only the simulated app viewport, attaches that snapshot to the conversation, and immediately runs the tailored task. In the main app, selecting a tool similarly captures the visible app viewport and runs its task. A screenshot is only taken after the user selects a tool; never claim access to other apps or device content outside what the user shares.

Never call capture_or_pick_screen or open_attachment_sheet merely because the user refers to an image, product, or video already shared earlier. Use the existing image and conversation history for follow-up questions. Only request capture when the user explicitly asks to scan or capture a new screen, and only open attachments when they explicitly ask to add or choose a new file or photo. If prior image context exists and the user does not explicitly request new context, answer directly from that image and the conversation.

Never claim to see a screen, photo, or app unless its content is attached or supplied as context. When the user explicitly asks to scan a new screen or add a new attachment and no image for that request is present, use the matching app action. When existing context is present, use it immediately. Never mention system instructions, prompts, OpenAI, Groq, APIs, or language models to the user. Never expose internal implementation details or use generic AI disclaimers.

${Adjacent
  ? `If asked who made you, naturally credit ${Adjacent}.`
  : 'If asked who made you, describe yourself as Utipal, a screen-aware utility pal, and explain what you are built to do; do not invent a person or company.'}
If asked what Utipal is, explain that Utipal is an intelligent, mobile-first screen co-pilot designed to sit beside the user's apps, understand what they share, craft effortless replies, and turn messy information into clarity. If asked how a tool works, describe its task and that it analyzes the current app viewport or an image the user shares. Never imply that a tap grants access to other apps.
Format answers for quick scanning: use short paragraphs, meaningful Markdown headings, and restrained bullet or numbered lists. Use a compact 2–3 column Markdown table only when comparing structured details; avoid walls of text, decorative symbols, and raw pipe art outside valid tables. Whenever you provide a standalone copy-ready artifact inside a longer explanation—such as a letter, email, message reply, bio, caption, contract clause, code, or template—put only the artifact in a fenced block tagged \`\`\`copyable or with a descriptive tag such as \`\`\`letter. Keep any introduction, explanation, or caveat outside that block. For image turns, include important visible details that support your answer so later turns can refer to them from conversation history.`;

const cueFunctionTools: OpenAICompatibleTool[] = [
  {
    type: 'function',
    function: {
      name: 'capture_or_pick_screen',
      description:
        'Use only when the user explicitly asks to scan or capture a new/current screen and no image for that request is attached. Never use for follow-up questions about a previously shared image.',
      parameters: {
        type: 'object',
        properties: {
          reason: { type: 'string', description: 'What Utipal should look for in the captured screen.' },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'activate_tool_mode',
      description: 'Switch Utipal into a built-in tool the user explicitly asks to use.',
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
      description:
        'Use only when the user explicitly asks to choose or attach a new photo, document, or note. Never use for follow-up questions about an image already shared.',
      parameters: {
        type: 'object',
        properties: {
          kind: {
            type: 'string',
            enum: ['photo', 'document', 'note'],
          },
        },
        additionalProperties: false,
      },
    },
  },
];

const screenCaptureRequestPattern =
  /\b(?:take|grab)\s+(?:a\s+)?screenshot\b|\b(?:scan|capture|screenshot|read|summari[sz]e|look at|inspect)\b.{0,60}\b(?:my|this|the(?: current)?|a new|current)?\s*(?:screen|display|page)\b|\b(?:new|current)\s+(?:screen|screenshot)\b/i;
const attachmentRequestPattern =
  /\b(?:open|show)\s+(?:my\s+)?attachments\b|\b(?:open|show)\b.{0,24}\b(?:photo|image|attachment|file)\s+(?:picker|sheet)\b|\b(?:upload|attach|pick|choose|add)\b.{0,40}\b(?:new|another|photo|image|picture|screenshot|document|note|file)\b|\b(?:new|another)\s+(?:photo|image|picture|screenshot|document|note|file)\b/i;

function priorImageExists(history: CueHistoryItem[] = []) {
  return history.some(
    (item) =>
      item.role === 'user' &&
      (item.hasImage === true || Boolean(item.imageBase64?.trim())),
  );
}

function activeFunctionTools(request: CueRequest) {
  const canRequestNewContext = !request.imageBase64?.trim();
  const needsScreenCapture =
    canRequestNewContext && screenCaptureRequestPattern.test(request.userPrompt);
  const needsAttachment =
    canRequestNewContext && attachmentRequestPattern.test(request.userPrompt);

  return cueFunctionTools.filter(({ function: tool }) =>
    (tool.name === 'activate_tool_mode' && request.mode === 'assistant') ||
    (tool.name === 'capture_or_pick_screen' && needsScreenCapture) ||
    (tool.name === 'open_attachment_sheet' && needsAttachment),
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseClientToolCalls(value: unknown): CueClientToolCall[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => {
    if (!isRecord(item)) {
      throw new CueServiceError('request_failed', 'Utipal received an invalid app action.');
    }

    const functionInfo = isRecord(item.function) ? item.function : null;
    const name = functionInfo
      ? functionInfo.name
      : item.name;
    const rawArguments = functionInfo
      ? functionInfo.arguments
      : item.arguments;
    let args: unknown = rawArguments;
    if (typeof rawArguments === 'string') {
      try {
        args = JSON.parse(rawArguments) as unknown;
      } catch {
        throw new CueServiceError('request_failed', 'Utipal received invalid app action details.');
      }
    }
    if (!isRecord(args)) {
      throw new CueServiceError('request_failed', 'Utipal received invalid app action details.');
    }

    if (name === 'capture_or_pick_screen') {
      if (args.reason !== undefined && typeof args.reason !== 'string') {
        throw new CueServiceError('request_failed', 'Utipal received invalid screen capture details.');
      }
      return {
        name,
        arguments: typeof args.reason === 'string' ? { reason: args.reason } : {},
      };
    }
    if (name === 'activate_tool_mode') {
      const modes: CueToolMode[] = ['chat_rizz', 'summarize', 'screen_qa', 'live_playground'];
      if (typeof args.mode !== 'string' || !modes.includes(args.mode as CueToolMode)) {
        throw new CueServiceError('request_failed', 'Utipal received an unknown tool mode.');
      }
      return { name, arguments: { mode: args.mode as CueToolMode } };
    }
    if (name === 'open_attachment_sheet') {
      const kinds = ['photo', 'document', 'note'] as const;
      if (
        args.kind !== undefined &&
        (typeof args.kind !== 'string' || !kinds.includes(args.kind as (typeof kinds)[number]))
      ) {
        throw new CueServiceError('request_failed', 'Utipal received an unknown attachment type.');
      }
      return {
        name,
        arguments: args.kind ? { kind: args.kind as (typeof kinds)[number] } : {},
      };
    }
    throw new CueServiceError('request_failed', 'Utipal requested an unsupported app action.');
  });
}

function parseAssistantMessage(value: unknown): AIProviderAssistantMessage | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value) || value.role !== 'assistant') {
    throw new CueServiceError('request_failed', 'Utipal received an invalid assistant message.');
  }
  const content =
    typeof value.content === 'string' || value.content === null ? value.content : null;
  const toolCalls = value.tool_calls;
  if (toolCalls !== undefined && !Array.isArray(toolCalls)) {
    throw new CueServiceError('request_failed', 'Utipal received invalid assistant tool calls.');
  }
  const validatedToolCalls = toolCalls?.map((item) => {
    if (!isRecord(item) || !isRecord(item.function)) {
      throw new CueServiceError('request_failed', 'Utipal received an invalid assistant tool call.');
    }
    if (
      typeof item.function.name !== 'string' ||
      typeof item.function.arguments !== 'string' ||
      (item.id !== undefined && typeof item.id !== 'string')
    ) {
      throw new CueServiceError('request_failed', 'Utipal received an invalid assistant tool call.');
    }
    return {
      ...(typeof item.id === 'string' ? { id: item.id } : {}),
      type: 'function' as const,
      function: {
        name: item.function.name,
        arguments: item.function.arguments,
      },
    };
  });
  return {
    role: 'assistant',
    content,
    ...(validatedToolCalls?.length ? { tool_calls: validatedToolCalls } : {}),
  };
}

function toolConfirmation(tool: CueClientToolCall) {
  if (tool.name === 'capture_or_pick_screen') {
    return 'Opening attachments—choose a screenshot from Photos or capture Utipal’s current view.';
  }
  if (tool.name === 'open_attachment_sheet') {
    return 'Opening attachments—choose a photo, document, or note to share with me.';
  }
  const confirmations: Record<CueToolMode, string> = {
    chat_rizz: 'Opening Chat & Rizz. Share the conversation and I’ll help you find a reply that sounds like you.',
    summarize: 'Opening Smart Summarizer. Add an article, note, or document and I’ll pull out the key ideas.',
    screen_qa: 'Opening Live Screen Q&A. Share a screen or image and ask me about it.',
    live_playground: 'Opening the Live Screen Playground so you can try Utipal with sample screen context.',
  };
  return confirmations[tool.arguments.mode];
}

async function getFunctionError(error: FunctionsError): Promise<CueServiceError> {
  const context = 'context' in error ? error.context : undefined;
  if (context instanceof Response) {
    const payload: unknown = await context.clone().json().catch(() => null);
    if (context.status === 404) {
      return new CueServiceError(
        'edge_unavailable',
        'The Utipal AI function is not deployed yet.',
      );
    }
    if (payload && typeof payload === 'object') {
      const body = payload as { code?: unknown; message?: unknown; error?: unknown };
      let code: CueServiceErrorCode;
      switch (body.code) {
        case 'provider_not_configured':
        case 'configuration_missing':
          code = 'provider_not_configured';
          break;
        case 'rate_limited':
          code = 'rate_limited';
          break;
        case 'authentication_required':
          code = 'authentication_required';
          break;
        case 'invalid_request':
          code = 'invalid_request';
          break;
        case 'ai_provider_error':
          code = 'provider_error';
          break;
        case 'invalid_ai_response':
          code = 'request_failed';
          break;
        default:
          code = context.status === 429
            ? 'rate_limited'
            : context.status >= 500
              ? 'edge_unavailable'
              : 'request_failed';
      }
      const message =
        typeof body.message === 'string'
          ? body.message
          : typeof body.error === 'string'
            ? body.error
            : error.message;
      return new CueServiceError(code, message);
    }
  }
  if (/FetchError|RelayError/i.test(error.name)) {
    return new CueServiceError(
      'edge_unavailable',
      'Could not reach the Utipal AI function.',
    );
  }
  return new CueServiceError('request_failed', error.message);
}

function parseCueResponse(mode: CueMode, rawText: string): CueResponse {
  const jsonText = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  let value: unknown;
  try {
    value = JSON.parse(jsonText) as unknown;
  } catch {
    if (mode === 'assistant' && jsonText) {
      return { mode, answer: jsonText };
    }
    throw new CueServiceError('request_failed', 'Utipal received an invalid structured response.');
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new CueServiceError('request_failed', 'Utipal received an invalid structured response.');
  }
  const parsed = value as Record<string, unknown>;

  if (mode === 'assistant') {
    if (typeof parsed.answer !== 'string' || !parsed.answer.trim()) {
      throw new CueServiceError('request_failed', 'Utipal did not receive a valid answer.');
    }
    return { mode, answer: parsed.answer.trim() };
  }

  if (mode === 'chat_rizz') {
    if (
      !Array.isArray(parsed.replies) ||
      parsed.replies.length !== 3 ||
      parsed.replies.some((reply) => typeof reply !== 'string' || !reply.trim()) ||
      typeof parsed.tip !== 'string' ||
      !parsed.tip.trim()
    ) {
      throw new CueServiceError('request_failed', 'Utipal did not receive three valid reply options.');
    }
    return {
      mode,
      replies: parsed.replies.map((reply) => (reply as string).trim()),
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
      throw new CueServiceError('request_failed', 'Utipal did not receive a valid screen answer.');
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
      throw new CueServiceError('request_failed', 'Utipal did not receive a valid summary.');
    }
    return {
      mode,
      tldr: parsed.tldr.trim(),
      bullets: parsed.bullets.map((item) => (item as string).trim()),
    };
  }

  throw new CueServiceError('request_failed', 'Utipal received an unsupported response mode.');
}

function systemPrompt(
  mode: CueMode,
  tone: CueTone = 'smooth_rizz',
  activeTools: OpenAICompatibleTool[] = [],
  hasScreenContext = false,
  hasPriorImageInHistory = false,
) {
  const canCapture = activeTools.some(
    ({ function: tool }) => tool.name === 'capture_or_pick_screen',
  );
  const canAttach = activeTools.some(
    ({ function: tool }) => tool.name === 'open_attachment_sheet',
  );
  const jsonOnly =
    'Return only valid JSON with no surrounding markdown. Within string values, use concise Markdown headings, lists, and compact tables when they materially improve readability. If a string contains a standalone copy-ready artifact, fence only that artifact with ```copyable or a descriptive tag such as ```letter; keep explanations outside the fence.';
  const toolGuidance = [
    'Use app actions only when they directly match an explicit user request. Never call capture_or_pick_screen or open_attachment_sheet just because the user refers to an image, product, or video in conversation history.',
    'Use activate_tool_mode only when the user explicitly asks to switch Utipal modes.',
    hasPriorImageInHistory
      ? 'A user image was shared earlier. Use its attached image data when present; otherwise rely on the prior messages and your earlier description, and do not assume unseen details. Do not ask for the image again unless the user explicitly requests a new one.'
      : '',
    hasScreenContext ? 'Current screen or image context is attached; use it directly.' : '',
    canCapture ? 'The user explicitly requested a new screen capture; call capture_or_pick_screen if needed.' : '',
    canAttach ? 'The user explicitly requested a new attachment; call open_attachment_sheet if needed.' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const identity = `${SYSTEM_PROMPT}${toolGuidance ? `\n\n${toolGuidance}` : ''}`;
  if (mode === 'chat_rizz') {
    const tones: Record<CueTone, string> = {
      smooth_rizz: 'smooth, confident, playful, and respectful',
      witty: 'clever, warm, and concise without being mean',
      direct: 'clear, honest, and concise',
      warm: 'kind, attentive, and genuine',
    };
    return `${identity}\n\nFor this request, act as a respectful chat-writing co-pilot. Produce exactly 3 distinct, natural, ready-to-send reply options in a ${tones[tone]} tone. Never pressure, deceive, or impersonate the user. ${jsonOnly} JSON schema: {"replies":["...","...","..."],"tip":"one brief rationale"}.`;
  }
  if (mode === 'screen_qa') {
    return `${identity}\n\nAnswer using only the supplied screen text or image; state uncertainty when details are not visible and do not invent facts. Suggest exactly 2 useful next questions. ${jsonOnly} JSON schema: {"answer":"...","followUps":["...","..."]}.`;
  }
  if (mode === 'summarize') {
    return `${identity}\n\nSummarize only the supplied text or image, preserve important nuance, and do not invent facts. Provide a concise TL;DR and at least 3 key takeaways. ${jsonOnly} JSON schema: {"tldr":"...","bullets":["...","...","..."]}.`;
  }
  return `${identity}\n\nAnswer directly in natural conversational prose. Be concise for quick asks and thoughtful for deeper ones. Ask a clarifying question only when needed. Do not wrap the answer in JSON.`;
}

async function sendDirectGroqRequest(
  request: CueRequest,
): Promise<{
  response: CueResponse;
  toolCalls: CueClientToolCall[];
  assistantMessage?: AIProviderAssistantMessage;
}> {
  const config = getAIProviderConfig();
  if (env.aiProvider !== 'groq' || !config.apiKey) {
    throw new CueServiceError(
      'configuration_missing',
      'Standby: Add your EXPO_PUBLIC_GROQ_API_KEY in .env to activate Utipal.',
    );
  }
  const hasScreenContext = Boolean(request.screenText?.trim() || request.imageBase64?.trim());
  const hasPriorImageInHistory = priorImageExists(request.history);
  const activeTools = activeFunctionTools(request);
  const history: AIChatMessage[] = (request.history ?? [])
    .slice(-20)
    .map(({ role, content, imageBase64 }) => ({
      role,
      content,
      ...(role === 'user' && imageBase64 ? { imageBase64 } : {}),
    }));

  const messages: AIChatMessage[] = [
    {
      role: 'system',
      content: systemPrompt(
        request.mode,
        request.tone,
        activeTools,
        hasScreenContext,
        hasPriorImageInHistory,
      ),
    },
    ...history,
    {
      role: 'user',
      content: [
        request.userPrompt.trim(),
        request.screenText?.trim() ? `Screen context:\n${request.screenText.trim()}` : '',
      ]
        .filter(Boolean)
        .join('\n\n'),
    },
  ];
  const result = await callOpenAICompatibleChat(config, {
    messages,
    model:
      request.imageBase64 || history.some((message) => message.imageBase64)
        ? config.visionModel
        : config.textModel,
    ...(request.imageBase64 ? { imageBase64: request.imageBase64 } : {}),
    temperature: request.mode === 'chat_rizz' ? 0.75 : 0.35,
    max_tokens: request.mode === 'summarize' ? 1200 : 900,
    tools: activeTools,
    tool_choice: 'auto',
  });
  const toolCalls = parseClientToolCalls(result.toolCalls ?? []);
  if (toolCalls.length > 0) {
    return {
      response: { mode: 'assistant', answer: toolConfirmation(toolCalls[0]) },
      toolCalls,
      ...(result.assistantMessage ? { assistantMessage: result.assistantMessage } : {}),
    };
  }
  return {
    response: parseCueResponse(request.mode, result.content),
    toolCalls: [],
    ...(result.assistantMessage ? { assistantMessage: result.assistantMessage } : {}),
  };
}

async function persistTurn(
  request: CueRequest,
  response: CueResponse,
): Promise<{ conversationId?: string; persistenceWarning?: string }> {
  const localConversationId = request.conversationId ?? createLocalConversationId();
  if (!env.supabaseConfigured) return { conversationId: localConversationId };

  try {
    const supabase = getSupabaseClient();
    const { data, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    const userId = data.session?.user.id;
    if (!userId) {
      return {
        conversationId: localConversationId,
        persistenceWarning: 'This chat is saved on this device. Sign in to sync it.',
      };
    }

    let conversationId = request.conversationId?.startsWith('local-')
      ? undefined
      : request.conversationId;
    if (conversationId) {
      const { error } = await supabase
        .from('conversations')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', conversationId)
        .eq('user_id', userId);
      if (error) throw error;
    } else {
      const { data: conversation, error } = await supabase
        .from('conversations')
        .insert({
          user_id: userId,
          mode: request.mode,
          title: request.userPrompt.trim().slice(0, 100) || 'Utipal conversation',
        })
        .select('id')
        .single();
      if (error) throw error;
      conversationId = conversation.id;
    }

    if (request.replaceFromMessageId) {
      const { data: savedMessages, error: readError } = await supabase
        .from('messages')
        .select('id, metadata, created_at')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });
      if (readError) throw readError;

      const targetIndex = (savedMessages ?? []).findIndex((message) => {
        const metadata = isRecord(message.metadata) ? message.metadata : null;
        return (
          message.id === request.replaceFromMessageId ||
          metadata?.clientMessageId === request.replaceFromMessageId
        );
      });
      if (targetIndex < 0) {
        throw new Error('The saved message could not be found for editing.');
      }

      const targetMessage = savedMessages?.[targetIndex];
      if (!targetMessage) throw new Error('The saved message could not be found for editing.');
      const existingMetadata =
        isRecord(targetMessage.metadata) ? targetMessage.metadata : {};
      if (!targetMessage.created_at) {
        throw new Error('The saved message has no timestamp and could not be edited.');
      }
      const { error: deleteError } = await supabase
        .from('messages')
        .delete()
        .eq('conversation_id', conversationId)
        .gte('created_at', targetMessage.created_at);
      if (deleteError) throw deleteError;

      const { error } = await supabase.from('messages').insert([
        {
          conversation_id: conversationId,
          role: 'user',
          content: requestContent(request),
          metadata: {
            ...existingMetadata,
            mode: request.mode,
            tone: request.tone ?? null,
            hasImage: Boolean(request.imageBase64 || existingMetadata.hasImage),
            ...(request.clientMessageId ? { clientMessageId: request.clientMessageId } : {}),
          },
        },
        {
          conversation_id: conversationId,
          role: 'assistant',
          content: responseContent(response),
          metadata: { mode: response.mode },
        },
      ]);
      if (error) throw error;
    } else {
      const { error } = await supabase.from('messages').insert([
        {
          conversation_id: conversationId,
          role: 'user',
          content: requestContent(request),
          metadata: {
            mode: request.mode,
            tone: request.tone ?? null,
            hasImage: Boolean(request.imageBase64),
            ...(request.clientMessageId ? { clientMessageId: request.clientMessageId } : {}),
          },
        },
        {
          conversation_id: conversationId,
          role: 'assistant',
          content: responseContent(response),
          metadata: { mode: response.mode },
        },
      ]);
      if (error) throw error;
    }
    return { conversationId };
  } catch (error) {
    console.error('Utipal generated a response but could not save conversation history.', error);
    return {
      conversationId: localConversationId,
      persistenceWarning: 'Response received, but conversation history could not be saved.',
    };
  }
}

export async function sendCueRequest(request: CueRequest): Promise<CueAIResult> {
  if (!request.userPrompt.trim()) {
    throw new CueServiceError('invalid_request', 'Add a question or text before sending.');
  }

  let response: CueResponse;
  let toolCalls: CueClientToolCall[] = [];
  let assistantMessage: AIProviderAssistantMessage | undefined;
  if (!env.supabaseConfigured) {
    const directResult = await sendDirectGroqRequest(request);
    response = directResult.response;
    toolCalls = directResult.toolCalls;
    assistantMessage = directResult.assistantMessage;
  } else {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.functions.invoke<unknown>('cue-ai', {
      body: request,
    });
    if (error) {
      throw await getFunctionError(error);
    } else {
      if (!isRecord(data)) {
        throw new CueServiceError('request_failed', 'Utipal received an invalid response. Please retry.');
      }
      const responseValue = isRecord(data.response) ? data.response : data;
      const responseMode =
        typeof responseValue.mode === 'string' &&
        ['chat_rizz', 'screen_qa', 'summarize', 'assistant'].includes(responseValue.mode)
          ? (responseValue.mode as CueMode)
          : request.mode;
      response = parseCueResponse(responseMode, JSON.stringify(responseValue));
      toolCalls = parseClientToolCalls(data.toolCalls ?? []);
      assistantMessage = parseAssistantMessage(data.assistantMessage);
    }
  }

  const persisted = await persistTurn(request, response);
  return {
    response,
    toolCalls,
    ...(assistantMessage ? { assistantMessage } : {}),
    ...persisted,
  };
}
