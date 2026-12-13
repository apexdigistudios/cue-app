# Cue

Cue is a screen-aware co-pilot built with React Native and Expo. It includes a frosted-glass orb, onboarding, a mobile-first assistant hub, Explore, and a screen-context playground. AI requests go through a Supabase Edge Function; provider secrets are never bundled in the client.

## Install

The SDK-compatible Expo and native modules:

```powershell
npx expo install expo-notifications expo-device @react-native-google-signin/google-signin expo-clipboard
```

The Supabase JavaScript client:

```powershell
npm install @supabase/supabase-js react-native-url-polyfill
```

## Configure local keys

The root `.env` and `supabase/.env` contain untracked placeholders. For local Expo Web testing only, add your Groq key to `EXPO_PUBLIC_GROQ_API_KEY`; that key is bundled into the client and must not be used in a production build. Production requests should go through the Supabase Edge Function, using `GROQ_API_KEY` (or `AI_API_KEY`) only as a server secret. Configure the Supabase URL and anon/publishable key when using the Edge Function, and never put the Firebase service-account JSON in an `EXPO_PUBLIC_` variable.

```powershell
Copy-Item .env.example .env
Copy-Item supabase\.env.example supabase\.env
```

`EXPO_PUBLIC_AI_PROVIDER` is a client-side label; set the actual provider in `supabase/.env` with `AI_PROVIDER`. Supported OpenAI-compatible providers are Groq, OpenRouter, OpenAI, Mistral, Together, and custom endpoints. `AI_API_KEY` is the provider-neutral server secret; Groq can alternatively use `GROQ_API_KEY`. `AI_BASE_URL`, `AI_MODEL`, and `AI_VISION_MODEL` override provider defaults. Keep anonymous AI disabled except for short-lived local testing.

## Set up Supabase

1. Create a Supabase project and configure Google under **Authentication → Providers**. Use the Google Web OAuth client ID and secret there.
2. Link this checkout and apply the schema:

   ```powershell
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```

3. Configure and deploy the Edge Function:

   ```powershell
   npx supabase secrets set --env-file supabase\.env
   npx supabase functions deploy cue-ai
   ```

The function validates Supabase user sessions itself. Guest sign-in requires enabling anonymous sign-ins in Supabase Auth. Usage logs store request lengths and token/latency metadata, not raw screen contents or prompts.

## Native Google Sign-In and push notifications

Native Google Sign-In and remote push notifications require an Expo development build; neither native feature runs in Expo Go. Add Firebase's `google-services.json` at the path configured in `app.json`; `app.config.js` applies that path only after the file exists, so web and placeholder-key builds remain valid. Add the matching `GoogleService-Info.plist` and iOS URL scheme before building for iOS. Configure FCM/APNs credentials for your development build. The web app intentionally skips native push registration.

```powershell
npx expo run:android
npx expo run:ios
```

On Windows, build iOS using Expo Build/EAS rather than `expo run:ios`.

## Run and verify

```powershell
npx expo start --web
npx expo lint
npx tsc --noEmit
npx expo-doctor
```
