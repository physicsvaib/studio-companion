# Directory: src/infra/voice

Intent: Holds 3 module(s) under `src/infra/voice`. Read individual files only when editing them.

- **kokoroOnnxWorker.ts** (95L) — Defines synthOnnxWarm.
  - Exports: `synthOnnxWarm`
  - Calls: `../../core/logging/logger`
- **kokoroTts.ts** (51L) — Defines KokoroProvider, KokoroConfig, sanitizeForSpeech, synthesizeKokoro.
  - Exports: `KokoroProvider`, `KokoroConfig`, `sanitizeForSpeech`, `synthesizeKokoro`
  - Calls: `../../core/logging/logger`, `./kokoroOnnxWorker`
- **nativeAudioPlayer.ts** (68L) — Defines stopNativeAudio, hasNativePlayer, playWavNative.
  - Exports: `stopNativeAudio`, `hasNativePlayer`, `playWavNative`
  - Calls: `../../core/logging/logger`
