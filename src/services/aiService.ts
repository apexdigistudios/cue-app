import { type FunctionsError } from '@supabase/supabase-js';

import { env } from '@/config/env';
import { callOpenAICompatibleChat, getAIProviderConfig, type AIChatMessage } from '@/services/aiProviders';
import { CueServiceError, type CueServiceErrorCode } from '@/services/serviceErrors';
import { getSupabaseClient } from '@/services/supabase';

export type CueMode = 'chat_rizz' | 'screen_qa' | 'summarize' | 'assistant';
export type CueTone = 'smooth_rizz' | 'witty' | 'direct' | 'warm';
export type CueHistoryItem = { role: 'user' | 'assistant'; content: string };

export type CueRequest = {
  mode: CueMode;
  userPrompt: string;
  screenText?: string;
  imageBase64?: string;
  tone?: CueTone;
  conversationId?: string;
  history?: CueHistoryItem[];
};

export type CueResponse =
  | { mode: 'chat_rizz'; replies: string[]; tip: string }
  | { mode: 'screen_qa'; answer: string; followUps: string[] }
  | { mode: 'assistant'; answer: string }
  | { mode: 'summarize'; tldr: string; bullets: string[] };

export type CueAIResult = {
  response: CueResponse;
  conversationId?: string;
  persistenceWarning?: string;
};

export async function deleteCueConversation(conversationId: string) {
  const supabase = getSupabaseClient();
  const { data, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const userId = data.session?.user.id;
  if (!userId) {
    throw new CueServiceError(
      'authentication_required',
      'Sign in or continue as guest to manage saved conversations.',
    );
  }
  const { error } = await supabase
    .from('conversations')
    .delete()
    .eq('id', conversationId)
    .eq('user_id', userId);
  if (error) throw error;
}

function requestContent(request: CueRequest) {
  return request.screenText
    ? `${request.userPrompt}\n\n[Screen context: ${request.screenText.length} characters]`
    : request.userPrompt;
}

function responseContent(response: CueResponse) {
  if (response.mode === 'chat_rizz') {
    return `${response.replies.map((reply, index) => `${index + 1}. ${reply}`).join('\n')}\n\n${response.tip}`;
  }
  if (response.mode === 'summarize') {
    return `TL;DR: ${response.tldr}\n\n${response.bullets.map((item) => `• ${item}`).join('\n')}`;
  }
  return response.answer;
}

async function getFunctionError(error: FunctionsError): Promise<CueServiceError> {
  const context = 'context' in error ? error.context : undefined;
  if (context instanceof Response) {
    const payload: unknown = await context.clone().json().catch(() => null);
    if (context.status === 404) {
      return new CueServiceError(
        'edge_unavailable',
        'The Cue AI function is not deployed yet.',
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
      'Could not reach the Cue AI function.',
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
    throw new CueServiceError('request_failed', 'Cue received an invalid structured response.');
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new CueServiceError('request_failed', 'Cue received an invalid structured response.');
  }
  const parsed = value as Record<string, unknown>;

  if (mode === 'chat_rizz') {
    if (
      !Array.isArray(parsed.replies) ||
      parsed.replies.length !== 3 ||
      parsed.replies.some((reply) => typeof reply !== 'string' || !reply.trim()) ||
      typeof parsed.tip !== 'string' ||
      !parsed.tip.trim()
    ) {
      throw new CueServiceError('request_failed', 'Cue did not receive three valid reply options.');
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
      throw new CueServiceError('request_failed', 'Cue did not receive a valid screen answer.');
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
      throw new CueServiceError('request_failed', 'Cue did not receive a valid summary.');
    }
    return {
      mode,
      tldr: parsed.tldr.trim(),
      bullets: parsed.bullets.map((item) => (item as string).trim()),
    };
  }

  if (typeof parsed.answer !== 'string' || !parsed.answer.trim()) {
    throw new CueServiceError('request_failed', 'Cue did not receive a valid answer.');
  }
  return { mode, answer: parsed.answer.trim() };
}

function systemPrompt(mode: CueMode, tone: CueTone = 'smooth_rizz') {
  const jsonOnly = 'Return only valid JSON with no markdown or extra text.';
  if (mode === 'chat_rizz') {
    const tones: Record<CueTone, string> = {
      smooth_rizz: 'smooth, confident, playful, and respectful',
      witty: 'clever, warm, and concise without being mean',
      direct: 'clear, honest, and concise',
      warm: 'kind, attentive, and genuine',
    };
    return `You are Cue, a respectful chat-writing co-pilot. Produce exactly 3 distinct, natural, ready-to-send reply options in a ${tones[tone]} tone. Never pressure, deceive, or impersonate the user. ${jsonOnly} JSON schema: {"replies":["...","...","..."],"tip":"one brief rationale"}.`;
  }
  if (mode === 'screen_qa') {
    return `You are Cue, a screen-aware assistant. Answer using only the supplied screen text or image; state uncertainty when details are not visible and do not invent facts. Suggest exactly 2 useful next questions. ${jsonOnly} JSON schema: {"answer":"...","followUps":["...","..."]}.`;
  }
  if (mode === 'summarize') {
    return `You are Cue, a careful reading assistant. Summarize only the supplied text, preserve important nuance, and do not invent facts. Provide a concise TL;DR and at least 3 key takeaways. ${jsonOnly} JSON schema: {"tldr":"...","bullets":["...","...","..."]}.`;
  }
  return `You are Cue, a helpful, concise, honest assistant. Answer directly, ask a clarifying question only when needed, and do not claim access to information not provided. ${jsonOnly} JSON schema: {"answer":"..."}.`;
}

async function sendDirectGroqRequest(request: CueRequest): Promise<CueResponse> {
  const config = getAIProviderConfig();
  if (env.aiProvider !== 'groq' || !config.apiKey) {
    throw new CueServiceError(
      'configuration_missing',
      'Standby: Add your EXPO_PUBLIC_GROQ_API_KEY in .env to activate Cue.',
    );
  }
  if (request.mode === 'screen_qa' && !request.screenText?.trim() && !request.imageBase64?.trim()) {
    throw new CueServiceError(
      'invalid_request',
      'Screen Q&A needs screen text or an image to analyze.',
    );
  }

  const messages: AIChatMessage[] = [
    { role: 'system', content: systemPrompt(request.mode, request.tone) },
    ...(request.history ?? []).slice(-12),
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
      request.mode === 'screen_qa' && request.imageBase64
        ? config.visionModel
        : config.textModel,
    ...(request.mode === 'screen_qa' && request.imageBase64
      ? { imageBase64: request.imageBase64 }
      : {}),
    temperature: request.mode === 'chat_rizz' ? 0.75 : 0.35,
    max_tokens: request.mode === 'summarize' ? 1200 : 900,
  });
  return parseCueResponse(request.mode, result.content);
}

async function persistTurn(
  request: CueRequest,
  response: CueResponse,
): Promise<{ conversationId?: string; persistenceWarning?: string }> {
  try {
    const supabase = getSupabaseClient();
    const { data, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    const userId = data.session?.user.id;
    if (!userId) {
      return { persistenceWarning: 'Sign in or continue as guest to save this conversation.' };
    }

    let conversationId = request.conversationId;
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
          title: request.userPrompt.trim().slice(0, 100) || 'Cue conversation',
        })
        .select('id')
        .single();
      if (error) throw error;
      conversationId = conversation.id;
    }

    const { error } = await supabase.from('messages').insert([
      {
        conversation_id: conversationId,
        role: 'user',
        content: requestContent(request),
        metadata: { mode: request.mode, tone: request.tone ?? null },
      },
      {
        conversation_id: conversationId,
        role: 'assistant',
        content: responseContent(response),
        metadata: { mode: response.mode },
      },
    ]);
    if (error) throw error;
    return { conversationId };
  } catch (error) {
    console.error('Cue generated a response but could not save conversation history.', error);
    return {
      conversationId: request.conversationId,
      persistenceWarning: 'Response received, but conversation history could not be saved.',
    };
  }
}

export async function sendCueRequest(request: CueRequest): Promise<CueAIResult> {
  if (!request.userPrompt.trim()) {
    throw new CueServiceError('invalid_request', 'Add a question or text before sending.');
  }

  let response: CueResponse;
  if (!env.supabaseConfigured) {
    response = await sendDirectGroqRequest(request);
  } else {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.functions.invoke<unknown>('cue-ai', {
      body: request,
    });
    if (error) {
      const functionError = await getFunctionError(error);
      if (
        env.aiProvider === 'groq' &&
        env.groqDirectConfigured &&
        (functionError.code === 'edge_unavailable' ||
          functionError.code === 'provider_not_configured')
      ) {
        response = await sendDirectGroqRequest(request);
      } else {
        throw functionError;
      }
    } else {
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        throw new CueServiceError('request_failed', 'Cue received an invalid response. Please retry.');
      }
      response = parseCueResponse(request.mode, JSON.stringify(data));
    }
  }

  const persisted = env.supabaseConfigured
    ? await persistTurn(request, response)
    : {};
  return { response, ...persisted };
}
