export type CueAIProvider = 'groq' | 'openrouter' | 'openai' | 'mistral' | 'together' | 'custom';

export const Adjacent = process.env.EXPO_PUBLIC_ADJACENT?.trim() ?? '';

const publicEnv = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? '',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '',
  firebaseWebClientId: process.env.EXPO_PUBLIC_FIREBASE_WEB_CLIENT_ID?.trim() ?? '',
  groqApiKey: process.env.EXPO_PUBLIC_GROQ_API_KEY?.trim() ?? '',
  groqTextModel:
    process.env.EXPO_PUBLIC_GROQ_TEXT_MODEL?.trim() || 'openai/gpt-oss-120b',
  groqVisionModel:
    process.env.EXPO_PUBLIC_GROQ_VISION_MODEL?.trim() ||
    'meta-llama/llama-4-scout-17b-16e-instruct',
  aiProvider: process.env.EXPO_PUBLIC_AI_PROVIDER?.trim().toLowerCase() ?? 'groq',
};

const aiProviders: CueAIProvider[] = [
  'groq',
  'openrouter',
  'openai',
  'mistral',
  'together',
  'custom',
];

function isConfigured(value: string) {
  return Boolean(value) && !/^(your[_-]|change[_-]?me|placeholder|<)/i.test(value);
}

function isValidSupabaseUrl(value: string) {
  if (!isConfigured(value)) return false;
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:') && !/YOUR_PROJECT/i.test(url.hostname);
  } catch {
    return false;
  }
}

export const env = {
  ...publicEnv,
  aiProvider: aiProviders.includes(publicEnv.aiProvider as CueAIProvider)
    ? (publicEnv.aiProvider as CueAIProvider)
    : 'groq',
  supabaseConfigured:
    isValidSupabaseUrl(publicEnv.supabaseUrl) && isConfigured(publicEnv.supabaseAnonKey),
  googleSignInConfigured: isConfigured(publicEnv.firebaseWebClientId),
  groqDirectConfigured: isConfigured(publicEnv.groqApiKey),
};
