import type { CueMode } from '@/services/aiService';

export type CueToolId =
  | 'summarize'
  | 'explain'
  | 'translate'
  | 'fact-check'
  | 'reply-helper'
  | 'extract-text'
  | 'action-items';

export type CueTool = {
  id: CueToolId;
  icon:
    | 'reader-outline'
    | 'bulb-outline'
    | 'language'
    | 'shield-checkmark-outline'
    | 'chatbubble-ellipses-outline'
    | 'scan-outline'
    | 'checkbox-outline';
  tint: 'summarize' | 'explain' | 'translate' | 'factCheck' | 'reply' | 'extractText' | 'actionItems';
  title: string;
  prompt: string;
  mode: CueMode;
};

export const cueTools: CueTool[] = [
  {
    id: 'summarize',
    icon: 'reader-outline',
    tint: 'summarize',
    title: 'Summarize',
    prompt: 'Summarize the visible content into a concise TL;DR and its most important takeaways.',
    mode: 'summarize',
  },
  {
    id: 'explain',
    icon: 'bulb-outline',
    tint: 'explain',
    title: 'Explain / Deep Dive',
    prompt: 'Explain the visible content clearly, unpack difficult ideas, and point out useful context.',
    mode: 'screen_qa',
  },
  {
    id: 'translate',
    icon: 'language',
    tint: 'translate',
    title: 'Translate',
    prompt: 'Translate the readable text in this screenshot into English, preserving its meaning and tone.',
    mode: 'assistant',
  },
  {
    id: 'fact-check',
    icon: 'shield-checkmark-outline',
    tint: 'factCheck',
    title: 'Fact-Check',
    prompt: 'Identify the main factual claims visible here and assess them carefully. Separate what the image supports from what cannot be verified; do not imply live web research.',
    mode: 'assistant',
  },
  {
    id: 'reply-helper',
    icon: 'chatbubble-ellipses-outline',
    tint: 'reply',
    title: 'Reply Helper',
    prompt: 'Read the visible conversation and suggest three natural replies that fit the context.',
    mode: 'chat_rizz',
  },
  {
    id: 'extract-text',
    icon: 'scan-outline',
    tint: 'extractText',
    title: 'Extract Text / OCR',
    prompt: 'Transcribe all legible text in this image, preserving useful line breaks. Mark uncertain words rather than guessing.',
    mode: 'assistant',
  },
  {
    id: 'action-items',
    icon: 'checkbox-outline',
    tint: 'actionItems',
    title: 'Action Items',
    prompt: 'Extract concrete action items from the visible content. Include an owner or deadline only when it is explicitly shown.',
    mode: 'assistant',
  },
];
