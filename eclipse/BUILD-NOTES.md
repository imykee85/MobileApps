# How to ship an Eclipse iOS build (notes so this is never forgotten)

- Project: Expo SDK 58, repo `imykee85/MobileApps`, app folder `eclipse/`, branch `claude/new-session-1h84ct`.
- EAS project id `1352dcda-d386-452f-9adf-27676e73a7e3`, App Store Connect app id `6844403491` (ASC key id `MLUAB5Q46X`, key file path set in `eas.json`, outside the repo).
- Start a build FROM THIS FOLDER with the EAS CLI and the owner's Expo token in the environment (the token is never written to a file or printed):
  `EXPO_TOKEN=<token> npx eas-cli build -p ios --profile production --non-interactive --auto-submit --no-wait`
  The build uploads the local folder, then submits to TestFlight by itself. Build 38 was made this way.
- Do NOT use the Expo connector's `build_run`: on 2026-12-15 it failed at "Resolve build configuration" (build 3678b240-fcf1-41d5-8299-fb8aac0fdb10) and never reached compiling.
- Never commit the `app.json` build number bump, nor any `.p8 .p12 .mobileprovision` or `credentials.json`.
- Only start a build when the owner says so ("Push build"), each time.
- Preview harness and the other helper scripts live in the session scratchpad, not in the repo.
- WHERE THE TOKEN IS: the owner already pasted the Expo token in this session's chat. Read it from the session transcript (`/root/.claude/projects/*/<session id>.jsonl`, a user message that mentions "expo" and "token", a 40-character string) into a shell variable and pass it as `EXPO_TOKEN`; check it with `npx eas-cli whoami` (shows jazzydrille). Never print or save it. When the owner says "you have the token", that is the authorisation to read it. Build 39 was started this way on 2026-12-15.

- Voice keys (2026-12-19): the ElevenLabs key is server-side only; it was replaced in Vercel. Nothing in the app changes.
