import type { CueCustomIconName } from '@/components/CueCustomIcon';

export type CueFeatureId =
  | 'screen-qa'
  | 'chat-rizz'
  | 'book-summary'
  | 'message-writer'
  | 'video-scene'
  | 'image-qa'
  | 'style-edits'
  | 'text-to-image'
  | 'translation'
  | 'song-id'
  | 'reminders'
  | 'quick-launcher'
  | 'tools'
  | 'person-removal'
  | 'call';

export type CueFeature = {
  title: string;
  description: string;
  icon: CueCustomIconName;
};

export const cueFeatures: Record<CueFeatureId, CueFeature> = {
  'screen-qa': {
    title: 'Screen Q&A',
    description: 'Ask Cue about what is on screen and get a clear answer in context.',
    icon: 'screen-scan',
  },
  'chat-rizz': {
    title: 'Chat & Rizz Co-Pilot',
    description: 'Explore reply ideas that match your tone and the conversation.',
    icon: 'rizz-chat',
  },
  'book-summary': {
    title: 'Book & Novel Summary',
    description: 'Pull out the main idea, themes, and details worth remembering.',
    icon: 'book',
  },
  'message-writer': {
    title: 'Message & Email Writer',
    description: 'Shape a thoughtful message or email for the moment.',
    icon: 'file-text',
  },
  'video-scene': {
    title: 'Video & Movie Scene ID',
    description: 'Ask about a scene, character, or visual detail.',
    icon: 'video',
  },
  'image-qa': {
    title: 'Image Q&A',
    description: 'Understand what stands out in an image and ask follow-up questions.',
    icon: 'photo',
  },
  'style-edits': {
    title: 'Style & Edits',
    description: 'Explore visual styles and edits for your images.',
    icon: 'cue-spark',
  },
  'text-to-image': {
    title: 'Text-to-Image',
    description: 'Turn a written idea into a visual concept.',
    icon: 'new-chat',
  },
  translation: {
    title: 'Dialogue Translation',
    description: 'Translate dialogue while keeping the tone and context.',
    icon: 'network',
  },
  'song-id': {
    title: 'Song Identification',
    description: 'Identify a song and explore the lyrics or artist.',
    icon: 'audio-bars',
  },
  reminders: {
    title: 'Smart Reminders',
    description: 'Turn a passing thought into a reminder at the right time.',
    icon: 'clock',
  },
  'quick-launcher': {
    title: 'Quick Launcher',
    description: 'Jump straight into the Cue feature you need.',
    icon: 'cue-spark',
  },
  tools: {
    title: 'Cue Tools',
    description: 'Explore a growing set of quick utilities built around your screen.',
    icon: 'tools',
  },
  'person-removal': {
    title: 'Person Removal',
    description: 'Clean up a photo by removing an unwanted person or object.',
    icon: 'screen-scan',
  },
  call: {
    title: 'Call Assistant',
    description: 'Get real-time help preparing for a call or finding the right words.',
    icon: 'voice-wave',
  },
};

export function isCueFeatureId(value: string): value is CueFeatureId {
  return Object.prototype.hasOwnProperty.call(cueFeatures, value);
}
