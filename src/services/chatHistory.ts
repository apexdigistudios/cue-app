import AsyncStorage from '@react-native-async-storage/async-storage';

import { env } from '@/config/env';
import { getSupabaseClient } from '@/services/supabase';

import type { CueMode } from '@/services/aiService';

const STORAGE_KEY = '@cue/conversations';
const MAX_LOCAL_CONVERSATIONS = 30;

export type StoredChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  imageUri?: string;
  hasImage?: boolean;
  mode?: CueMode;
  thinkingDurationSeconds?: number;
};

export type StoredCueConversation = {
  id: string;
  title: string;
  mode: string;
  updatedAt: string;
  messages: StoredChatMessage[];
};

export type CueConversationSummary = Omit<StoredCueConversation, 'messages'> & {
  messageCount: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStoredMessage(value: unknown): value is StoredChatMessage {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    (value.role === 'user' || value.role === 'assistant') &&
    typeof value.content === 'string' &&
    typeof value.createdAt === 'string' &&
    (value.imageUri === undefined || typeof value.imageUri === 'string') &&
    (value.hasImage === undefined || typeof value.hasImage === 'boolean') &&
    (value.mode === undefined ||
      value.mode === 'chat_rizz' ||
      value.mode === 'screen_qa' ||
      value.mode === 'summarize' ||
      value.mode === 'assistant') &&
    (value.thinkingDurationSeconds === undefined ||
      typeof value.thinkingDurationSeconds === 'number')
  );
}

function isStoredConversation(value: unknown): value is StoredCueConversation {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.mode === 'string' &&
    typeof value.updatedAt === 'string' &&
    Array.isArray(value.messages) &&
    value.messages.every(isStoredMessage)
  );
}

async function readLocalConversations(): Promise<StoredCueConversation[]> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  let value: unknown;
  try {
    value = JSON.parse(raw) as unknown;
  } catch {
    throw new Error('Utipal could not read saved conversations from this device.');
  }
  if (!Array.isArray(value) || !value.every(isStoredConversation)) {
    throw new Error('Utipal found invalid saved conversation data on this device.');
  }
  return value;
}

async function writeLocalConversations(conversations: StoredCueConversation[]) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
}

export function createLocalConversationId() {
  return `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export async function saveLocalCueConversation(conversation: StoredCueConversation) {
  const conversations = await readLocalConversations();
  const next = [
    conversation,
    ...conversations.filter((item) => item.id !== conversation.id),
  ]
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
    .slice(0, MAX_LOCAL_CONVERSATIONS);
  await writeLocalConversations(next);
}

export async function listCueConversations(): Promise<CueConversationSummary[]> {
  const localConversations = await readLocalConversations();
  const merged = new Map(
    localConversations.map((conversation) => [
      conversation.id,
      { ...conversation, messageCount: conversation.messages.length },
    ]),
  );

  if (env.supabaseConfigured) {
    const supabase = getSupabaseClient();
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    if (sessionData.session?.user) {
      const { data, error } = await supabase
        .from('conversations')
        .select('id, title, mode, updated_at, created_at')
        .eq('user_id', sessionData.session.user.id)
        .order('updated_at', { ascending: false })
        .limit(MAX_LOCAL_CONVERSATIONS);
      if (error) throw error;

      for (const conversation of data ?? []) {
        const local = merged.get(conversation.id);
        merged.set(conversation.id, {
          id: conversation.id,
          title: conversation.title,
          mode: conversation.mode,
          updatedAt: conversation.updated_at ?? conversation.created_at,
          messageCount: local?.messageCount ?? 0,
          messages: local?.messages ?? [],
        });
      }
    }
  }

  return [...merged.values()]
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
    .map(({ messages: _messages, ...summary }) => summary);
}

export async function loadCueConversation(id: string): Promise<StoredCueConversation> {
  const local = (await readLocalConversations()).find((conversation) => conversation.id === id);
  if (local) return local;
  if (!env.supabaseConfigured) throw new Error('This conversation is not saved on this device.');

  const supabase = getSupabaseClient();
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const userId = sessionData.session?.user.id;
  if (!userId) throw new Error('Sign in to load this saved conversation.');

  const { data: conversation, error: conversationError } = await supabase
    .from('conversations')
    .select('id, title, mode, updated_at, created_at')
    .eq('id', id)
    .eq('user_id', userId)
    .single();
  if (conversationError) throw conversationError;

  const { data: messages, error: messagesError } = await supabase
    .from('messages')
    .select('id, role, content, created_at, metadata')
    .eq('conversation_id', id)
    .order('created_at', { ascending: true });
  if (messagesError) throw messagesError;

  return {
    id: conversation.id,
    title: conversation.title,
    mode: conversation.mode,
    updatedAt: conversation.updated_at ?? conversation.created_at,
    messages: (messages ?? []).flatMap((message) =>
      (message.role === 'user' || message.role === 'assistant') &&
      typeof message.content === 'string'
        ? [
            {
              id: message.id,
              role: message.role,
              content: message.content,
              createdAt: message.created_at,
              ...(isRecord(message.metadata) &&
              (message.metadata.mode === 'chat_rizz' ||
                message.metadata.mode === 'screen_qa' ||
                message.metadata.mode === 'summarize' ||
                message.metadata.mode === 'assistant')
                ? { mode: message.metadata.mode }
                : {}),
              ...(isRecord(message.metadata) && message.metadata.hasImage === true
                ? { hasImage: true }
                : {}),
            },
          ]
        : [],
    ),
  };
}

export async function deleteStoredCueConversation(id: string) {
  if (!id.startsWith('local-') && env.supabaseConfigured) {
    const supabase = getSupabaseClient();
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    const userId = sessionData.session?.user.id;
    if (!userId) throw new Error('Sign in to delete this saved conversation.');

    const { error } = await supabase
      .from('conversations')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);
    if (error) throw error;
  }

  const conversations = await readLocalConversations();
  await writeLocalConversations(conversations.filter((item) => item.id !== id));
}
