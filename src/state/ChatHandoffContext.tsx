import { createContext, useCallback, useContext, useRef } from 'react';
import type { ReactNode } from 'react';

import type { CueHistoryItem } from '@/services/aiService';
import type { CueToolId } from '@/tools';

export type ChatHandoff = {
  history: CueHistoryItem[];
  draft: string;
  screenUri: string | null;
  conversationId?: string;
  activeToolId: CueToolId | null;
};

type ChatHandoffContextValue = {
  publishHandoff: (handoff: ChatHandoff) => void;
  subscribeToHandoff: (listener: (handoff: ChatHandoff) => void) => () => void;
};

const ChatHandoffContext = createContext<ChatHandoffContextValue | null>(null);

export function ChatHandoffProvider({ children }: { children: ReactNode }) {
  const pendingHandoff = useRef<ChatHandoff | null>(null);
  const listeners = useRef(new Set<(handoff: ChatHandoff) => void>());
  const publishHandoff = useCallback((handoff: ChatHandoff) => {
    pendingHandoff.current = handoff;
    if (listeners.current.size === 0) return;
    pendingHandoff.current = null;
    listeners.current.forEach((listener) => listener(handoff));
  }, []);
  const subscribeToHandoff = useCallback((listener: (handoff: ChatHandoff) => void) => {
    listeners.current.add(listener);
    if (pendingHandoff.current) {
      const handoff = pendingHandoff.current;
      pendingHandoff.current = null;
      listener(handoff);
    }
    return () => listeners.current.delete(listener);
  }, []);

  return (
    <ChatHandoffContext.Provider value={{ publishHandoff, subscribeToHandoff }}>
      {children}
    </ChatHandoffContext.Provider>
  );
}

export function useChatHandoff() {
  const context = useContext(ChatHandoffContext);
  if (!context) {
    throw new Error('useChatHandoff must be used inside ChatHandoffProvider');
  }
  return context;
}
