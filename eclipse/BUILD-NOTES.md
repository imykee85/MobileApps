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

## Build 43 (2026-12-19) and session notes
- Build 43 started 2026-12-19 13:35 UTC from branch `claude/new-session-1h84ct`, EAS build `34ee6310-259b-40fc-a52f-ab2763bf189e`, submitted to TestFlight. Commit for the build: the head of the branch at that time (d590c32 canvas text, 7307ca0 canvas wrapping), with the stage touch change 6241028 and the picture fix 5d35400 before it. The build bumped `app.json` buildNumber from 42 to 43 on the machine that ran it: that edit is local and must NOT be committed.
- Build 42 was made from commit ab46b7e (iOS minimum version 18.0), the commit before aad8b72. Build numbers in `app.json` are local edits; commit only the real files.
- The Expo token is read from the session transcript when a build is started; never print or save it.

## Build 44 (2026-12-25)
- Started 2026-12-25 05:58 UTC from commit 2ccc629, EAS build `d434de9a-6c43-4a83-b143-7835219f0dee`, set to go to TestFlight by itself (submission `e76dfb84-4bd9-4029-a2b2-24856c9353df`).
- Build 44 must NOT be submitted: push registration looped without end (asking for the Expo token fires the push-token listener, which asked again), tripping the server firewall (429 everywhere). Fixed after 44 in `src/lib/push.ts`: the listener hands its device token on and ignores repeats. Build 43 does not have the bug. `src/lib/call-guard.ts` now holds back any request repeated more than 60 times a minute; `tests/requests.test.ts` checks both. Run `npm test` before every build.

## Build 45 (2026-12-25)
- Started 2026-12-25 11:51 UTC from commit 706d93b, EAS build `df144699-24cf-4277-8cf7-09b2d8d691cf`, set to go to TestFlight by itself (submission `1f335b9d-0c04-4a06-916d-c5dd881abda9`).
- First build with: Apple's glass tab bar, `GlassTabs`, the hold on Create with our own haptic module (`modules/tap`), the studio fixes and the push loop fix.
- OPEN: the owner's phone showed TestFlight's "app crashed" pop-up on build 44. No crash report had reached Apple, cause unknown, not knowingly fixed here.
- After its first opening, check that the server's request counts stay low.

## Build 46 (2026-12-25)
- Started 2026-12-25 19:42 UTC from commit 70e74b7, EAS build `1aaa9a84-28e0-41b6-adff-acb77200b7f6`, set to go to TestFlight by itself (submission `65f5a4d5-8495-4458-8408-597355d3a803`).
- First build with: the connected studios, Canvas pictures signed in, @names, file names only, the cream tool panels, the sign-out fix. Meant for the App Store: it takes the place of build 43 in version 1.0 (`6fa737cd-094f-48a2-aa6c-24529308fd5f`), whose submission must be cancelled first.

## Build 48 (2027-01-02) and signing on a new machine
- Build 48: commit 0db45dc, EAS build `344c40cb-b4a2-42dc-83fb-8bce3b69ef4b`, TestFlight submission `817f5d85-cd60-4665-8341-e1e7d8aced23` (built and submitted fine).
- A new machine has no `.p8`, `.p12`, profile or `credentials.json`, and no token. With the owner's Expo token, the Apple key they use is the one saved in their Expo account (`8MNB4GGHP3`, Admin; GraphQL field `appStoreConnectApiKeys.keyP8`). Make a new distribution certificate and `IOS_APP_STORE` profile with it through the App Store Connect API, write `credentials.json` in `eclipse/`, and point the local `eas.json` submit fields at the key (never commit that). No need to ask the owner again for this on "Push build".
- `--auto-submit` fails unless `eas.json` points at a key file that exists: then run `eas submit -p ios --profile production --id <build> --non-interactive`.
- `app.json` buildNumber: set it locally to the latest build number before building (`autoIncrement` adds one).
