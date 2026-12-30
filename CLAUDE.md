# Eclipse iOS app (mobile) — project notes

Expo SDK 58 / React Native app for Eclipse (the webapp is `imykee85/CosmosLabs-Eclipse-Studio`). App code is in `eclipse/`. Bundle `com.cosmoslabsai.eclipse`, iOS minimum 18.0, App Store app ID 6844403491. Branch: develop only on `claude/new-session-1h84ct`. Owner's phone: iPhone 12 Pro Max, app pages laid out at 570 px.

## Rules
- NEVER GUESS: read the webapp code (`src/components/...` in the webapp repo) before porting any screen, control or wording. Match it; do not invent.
- Build ONLY on the owner's words "Push build". Push code first, build separately.
- Never commit `eclipse/app.json` (it carries a local build-number edit), `.p8`, `.p12`, `.mobileprovision` or `credentials.json`.
- Never print or save the Expo token. Pass it only as an environment variable for one build, as `BUILD-NOTES.md` describes.
- Never list undone work of ours in status answers; answer with what is done and what needs the owner.
- Run before every push: `npx tsc --noEmit -p .` and `npx eslint <changed files>` inside `eclipse/`.

## Security rules (audit of 2026-12-25; keep them)
- The sign-in token goes to our own server only. Check an address with `isServerUrl`, build one with `serverUrl` (`src/lib/config.ts`), show a picture with `pictureSource` (`src/lib/api.tsx`). Never `startsWith(API_URL)`: a look-alike host passes it.
- Every web view is `WebPage` (`src/components/WebPage.tsx`): it never leaves its page. Pages are built with `bundledPage` / `scriptJson` (`src/lib/web-page.ts`), so a person's text cannot run as code, and signed in with `usePageSignIn` (a token lasts about a minute; never fetch one once and keep it).
- Page code is bundled, never loaded from a CDN. The 3D viewer and the Motion player are `scripts/viewer-entry.ts` and `scripts/motion-entry.ts` (`node scripts/build-pages.mjs`). Every entry starts with `scripts/web-boot.ts`.
- Anything kept on the phone for a person is listed in `src/lib/account.ts`, which removes it at sign-out and when another person signs in. Sign out only through `useSignOut`.
- An address (deep link) may fill a box, never send or spend. A message for Core goes through `src/lib/handoff.ts`.
- `npm test`, `npm run typecheck` and `npm run lint` (0 errors) before every push.

## Structure (key files)
- `eclipse/src/components/PlusMenu.tsx`: every `+` upload button. A custom card (Photo Library, Take Photo or Video, Choose Files), opened above the button. Matches the webapp screenshot (commit 68b9600). Source type `Source` in `src/lib/device-pick.ts`.
- `eclipse/src/components/AttachTile.tsx`: 80 px attachment tiles with a corner close button, no number tags. Used in every prompt box.
- `eclipse/src/components/PromptDock.tsx`: prompt box shell (`inside` tiles, `above` row).
- `eclipse/src/components/AuthShell.tsx`: sign-in and sign-up card. Pass `photo={PHOTO}` for the background picture (`assets/signin/bg-1.png`); the verify-email step uses it too (commit 02ae709).
- `eclipse/src/app/(tabs)/settings.tsx` and `src/components/BillingSections.tsx`: Settings and Billing. On iPhone the packs are bought through Apple (`IapTopUp`); the top-up section is removed from Billing (commit 1877638) and the packs live on "View plans". Auto top-up is web-only: Apple does not allow silent charges.
- `eclipse/src/components/tools/Stages.tsx`: 3D light and camera stage in a WebView. Picture passed as a data address; touch lock on the sheet's scroll (commit 6241028).
- `eclipse/scripts/canvas-entry.tsx` and `eclipse/src/generated/canvas-page.ts`: canvas bundled from the webapp by `scripts/build-canvas.mjs`. Text uses the webapp's sizes and wraps inside cards (commit 7307ca0). Regenerate the bundle after editing the entry.
- INSPECT (2026-12-30): `eclipse/src/components/InspectSheet.tsx` opens one Previs scene in the website's own scene studio, bundled by `eclipse/scripts/build-inspect.mjs` (entry `inspect-entry.tsx`) into `src/generated/inspect-page.ts`. Re-run it when the website's `src/components/previs` or `src/lib/previs/studio` changes. Atlas is host page "scene": he sees the scene's pictures (`attach`) and his steps are done at once (`steps`, `sceneHost` in `webhost.ts`). Previs has two levels (Previs 1, Previs 2) and Atlas or Midas writes, the same lists as the website's `src/lib/shot/code/models.ts`; re-run `build-canvas.mjs` too when those change.
- `eclipse/src/components/PrevisScreen.tsx` (with `src/lib/previs.ts`): Previs, the webapp's `src/components/shot/code/CodeStudio.tsx` as a native screen (2026-12-24). Opened by the Previs card on ShotMap's start page (`build-shot.mjs` replaces the web's Previs with a message to the app). Same server routes (`/api/previs`), same films on both. It draws over ShotMap inside ShotMap's window, so it carries its own `RightsGateHost`, `AlertHost`, `FloatingFigure` and `AtlasPanel`: the phone cannot open a window from the root while another is open. With Atlas on, his panel and this chat are one conversation (`own` on the Atlas host in `src/lib/atlas/store.ts`). SECRET: nothing about what Previs runs on may appear in the app, its texts or its bundle.
- `eclipse/src/theme.tsx`: colours copied from the webapp's `app-theme.css`. `useTheme()` gives `t.card`, `t.fg`, `t.line`, `t.mode`.
- `eclipse/BUILD-NOTES.md`: build history and the token rule. `README.md`: session notes.

## Where things stand (2026-12-25, end of day; newest facts win)
- Version 1.0 with build 46 was waiting for Apple's review on 2026-12-25; it goes on sale by itself once approved. The owner submits, never us.
- After build 46, waiting for "Push build": `a810377` ShotMap without the old camera while the 3D one loads, `e5daecc` Change Camera preview at once and no red dot, `ea8141e` the seven new models, `c1d3fe9` the Nano Banana 3 extras.
- The seven new models are ON for everyone on the server since 2026-12-25 (the webapp's `/admin/models`). Build 46 does not have their screens. HappyWan and Muse Video 2 stay hidden until their keys are saved in Vercel. None has made a real result yet; the owner tests them after funding the makers.
- The owner took the next build and Apple's review off the "what's left" list: do not list them again.

## Earlier app history (every commit is listed in `HISTORY.md`; the milestones below are checked against it)
- `4e87ca3` initial commit; `e00392a` Expo SDK 58 app with Clerk sign-in, four tabs and signed calls to the server; `744772f` Expo project link and `eas.json`.
- `ab46b7e` iOS minimum version 18.0 (build 42 was made from it).
- `0eadbc1` Why Eclipse film and poster download at launch and stay on the phone; `aad8b72` no homepage preload on the welcome screen.
- `d67d009` upload `+` buttons show a spinner while a file is added, on every screen.
- `9c5f4e9` one pop-up for every `+`, uploads shown in Core, Atlas, Prompts and Treatment chats, Atlas Using row, resume-screen fix, Relight and Change Camera picture and drag.
- `9b44148`, `cbd36fa`, `5d35400`, `6241028`, `d590c32`, `7307ca0`: the 2026-12-19 items in the log below.

## Session log
- 2026-12-19: upload tiles in prompt boxes (mobile `cbd36fa`), upload order (`9b44148`), stage touch lock (`6241028`), canvas text sizes (`d590c32`, `7307ca0`), notes (`c964d54`, `9f3ce08`).
- 2026-12-20: upload pop-up matches the webapp (`68b9600`), verify-email background (`02ae709`), top-up section removed from Billing (`1877638`).
- 2026-12-22: Relight and Change Camera "3D preview isn't available" fixed. Cause: `downloadFileAsync` refuses to download over a file that exists, and the same picture always has the same name, so only the first open of a picture worked; a still from a clip (Video Studio) is a local file and could never be downloaded. Each load now has its own temporary file (deleted afterwards), local files are read directly, an expired picture link falls back to `/api/generations/<id>/file` with the sign-in header, the picture is made at most 1280 px and sent to the web view once. The message shows only when the 3D scene itself cannot run. The custom colour circle opens the phone's colour picker (`CustomColor`). THE PANEL DESIGN STAYS THE APP'S OWN (owner 2026-12-22): a request to make a tool work like the webapp means its function, never its layout, sizes or controls. Re-run `scripts/build-stage.mjs` after editing `stage-entry.tsx`.

- 2026-12-24: Previs added to the app (see Structure). ShotMap page re-bundled from the webapp. The upload agreement and the app's pop-ups now also show inside the Atlas panel and Previs.

## Also true today (2026-12-20)
- App Store screenshots: the owner asked for a text-legibility check of the nine submitted images (1320x2868). Higgsfield 4K upscales and Nano Banana 3 enhancements were run into the webapp scratchpad `shots/` folder (2 credits each). Those are not the submitted size and have not been checked. The original captures are zipped as `eclipse-store-screenshots-originals.zip` in the scratchpad, matched by name only.
- The upload pop-up order (Photo Library, Take Photo or Video, Choose Files) replaces the earlier Camera, Photo Library, Choose Files order, to match the owner's webapp screenshot.
- Billing on iPhone: auto top-up does not exist in the app (it is web-only). Earlier I wrongly said it did; check the code before saying a feature exists.
- Answers about history must come from the saved session transcript, searched first.

- 2026-12-24: Motion plays and saves the sound a motion makes itself (`MotionPlayer.tsx`, asks the site's frame for it); 3D models are viewed and sent to ShotMap through the site's lighter copy (`?view=1`), downloads use the original; Previs videos play with sound. Needs an iOS build ("Push build").

- 2026-12-24: Previs 4 in the app, the same as the webapp: the model and its graphics card chip (L40S, RTX PRO 6000), three pictures with "Film it" and its price, "Film all", "Carry on" when a film stopped half-way, the storyboard's plan opens on tap and shows the person's own picture until a scene is built. The bell and phone alerts open the film (`/generate?previs=<id>` becomes `/video?previs=<id>` in `appPath`; `ShotMapSheet` takes `film`). SECRET as before; only the two card names may be shown. Not seen on a phone. Needs an iOS build ("Push build").
- 2026-12-24: Previs writing costs 1.5x its cost (was 2.5x; owner). The price is worked out on the server (`PREVIS_MARGIN`), so the app has the same price with no new build. Never put a Previs price in the app.
- 2026-12-25: security and clean-code audit. Fixed: token could go to a look-alike or storage host; a file or project name could run code in the editors; the 3D viewer and Motion loaded code from a CDN; web views could be led to other pages; the last person's drafts, chats, pictures and purchases link stayed after sign-out; Core sent its message again after a restart; a saved chat could be overwritten when it had not loaded; a treatment chat could be saved into another project; 3D, Motion and Canvas pictures stopped loading after a minute (old token); plan locks stayed after buying; downloads without "keep" showed an error; Apple token changes registered the wrong push token. Unused code removed, ESLint 35 errors to 0. Canvas and the video editor were bundled from the website as of `c6cd0b9d` and ShotMap from `92861e9d`, so nothing else changed. Needs an iOS build ("Push build").
- 2026-12-25 (later): ShotMap and Canvas text at the dashboard's sizes (set in `scripts/build-shot.mjs` and `build-canvas.mjs`, 11 pt smallest; the video editor is still 9 to 10 pt); every Canvas node is 300 px wide; sign-in card in the website's sizes (`AuthLook` and `web()` in `ui.tsx`); Library shows short file names; manuals, Image to 3D, a variations canvas and chat pictures open in the app, not the website; Manage subscription goes by `plan.via` from `/api/billing`. X rule: top left on full screens, top right on panels and pop-ups. Panels close by swiping their top down (`SwipeDown.tsx`, and `scripts/web-swipe.ts` inside ShotMap and Canvas).
- Canvas and ShotMap are bundled from the webapp (Canvas since 2026-12-25 from branch `feature/seven-models`, which adds the switchable models).

## Before every build (2026-12-25, after build 44 flooded the server)
- Any effect that registers a listener and calls the thing that fires it can loop. Read the library's native code before wiring one, and add a test.
- Every API call goes through `src/lib/api.tsx`, which holds back a runaway (`call-guard.ts`). Do not call `fetch` for our own API around it.
- Panels close by a downward drag anywhere (`SwipeArea` / `SwipeScroll` inside `SwipeRoot`, gesture handler). Any new slide-up panel uses them.
- Pages opened from the account panel return to it (`src/lib/panel-return.ts`).
- Light mode has no beige fills: `input` and `hover` are white, and a white fill with no outline of its own takes `borderWidth: t.edge, borderColor: t.line`. Never hard-code red for a selected state: tint `t.accent`. Chips in one prompt box share one fill. Text sizes follow the dashboard (body 15, buttons 14, card titles 18).

## Bottom tabs (2026-12-25, owner: Apple's liquid glass when switching tabs)
- iOS 26 and later: Apple's own tab bar (`src/components/NativeTabBar.ios.tsx`, `Tabs.Host` of react-native-screens, already in the app). It is only the bar: the screens stay in expo-router's tabs, and `(tabs)/_layout.tsx` leaves an empty strip for it. It sits outside `ScaleView`, in real points. It acts only on a person's own tap (`actionOrigin === "user"`), so the bar and the router cannot call each other in a loop.
- Older iPhones and the web preview keep the drawn bar in `(tabs)/_layout.tsx`. Shared rules (which tab, when hidden, the Create slot): `src/lib/tab-bar.ts`, tests in `tests/tab-bar.test.ts`.
- Icons are image files in `assets/tabs/<name>@3x.png` (78 px, black on clear, coloured by the phone). A new studio needs one, plus its line in `ICONS`.
- Full-screen pop-ups opened from a page must be a `Modal`, or they open under the bar. The glass can only be judged on a real iPhone.
- Real iPhone preview without a build: Expo connector `sandbox_create` (MACOS, `gitRef` = the branch, short `maxDurationMinutes`), stub Clerk, notifications, secure store, menu, speech and purchases in `metro.config.js`, `npx expo start --go --localhost --no-dev --minify --ios`, tap with `agent-device`, record with `xcrun simctl io recordVideo`. Used 2026-12-25; it is billed per minute, so stop it at once. Expo's cloud simulators are not open to this account.
- Bars of choices inside pages (Projects/Bin, Library, Settings, Treatment, Audio, Design, Assets, Gallery, Canvas, Portfolio, the Bin, New voice, the Ingredients pop-up) all use `src/components/GlassTabs.tsx`: a grey pill that turns into the phone's clear glass while it moves and can be dragged (older iPhones: it only slides). Use it for any new either/or bar; do not draw one by hand. Never put `opacity` on the glass or its parents (iOS drops the effect); it is switched with `glassEffectStyle`. Setting chips in prompt boxes are not bars.
- Hold on Create (`src/lib/create-hold.ts`, `CreateMenu.tsx`, tests in `tests/create-hold.test.ts`): opens after 0.38 s with a heavy tap, the same finger slides onto a studio (a selection tick per row) and lifting opens it; lifting without sliding leaves the menu open. The menu is an overlay in `app/_layout.tsx`, NOT a `Modal`: a Modal is another window and the finger could not slide onto it. In a browser a still finger closes it on lifting (the browser adds a click); an iPhone does not.
- **STUDIO CHECK (2026-12-25), rules that came out of it:** poll with `setInterval`, never a timeout that only the last good answer renews (one failed look stopped 3D, Motion and Add sound for good). A refusal carries its details in `ApiError.data` (never `.body`), credits in ledger tenths go through `fmtCredits`, and there is NO upgrade pop-up in the app, so UPGRADE and SUBSCRIBE errors must be shown as text. Pictures that stay on screen use our own addresses with the sign-in (`pictureSource`), because storage links die after about 10 minutes. Motions can use clips (`scripts/motion-entry.ts`, rebuild with `scripts/build-pages.mjs`). Previs has no route: it opens inside ShotMap.
- **HAPTICS (2026-12-25):** build 44 opened the Create menu but no tap was felt, though the phone's own haptics work. expo-haptics 58 waits for the app's own work before it fires (expo/expo#55695). Use `src/lib/tap.ts` (`tapReady`, `thud`, `tick`), never expo-haptics directly: it calls our own small iOS module `eclipse/modules/tap`, linked by itself at build time. It compiled on a Mac (Xcode 27.1, for iPhone) on 2026-12-25; not yet felt on a phone, build 45 is the first with it.
- **TOOL PANELS IN LIGHT MODE (owner 2026-12-25):** the panel itself is the app's own cream (`t.panel`; `ToolSheet`, `ImageEditor`, `<Sheet tool>`), and only the options on it (tabs, buttons, sliders, menus, text boxes) are white, as in ShotMap. "Remove the beige fill" meant those options, never the background. The 3D stage and picture areas inside the tools keep their original colour (`t.stage`, #f1ede7, no outline; `.ss-view` in ShotMap). Dark mode is unchanged. Not in build 45.
- **NAMES, @NAMES, PICTURES (owner 2026-12-25, after build 45):** pictures and videos are listed by file name only (`tileName` in `src/lib/file-name.ts`), never by prompt, model, size or date: Library, Gallery, Assets, every Ingredients picker (the website's `ReferencePicker` too). Typing @ in the Image and Video Studio boxes opens `MentionMenu`. Canvas shows no port labels in the app. In the bundled pages an `<img>`, `<video>` or `<audio>` with one of our `/api/` addresses is fetched with the sign-in by `scripts/web-boot.ts`; rebuild all pages after touching it.
- Yoga does not combine `width: "100%"`, `maxWidth` and `aspectRatio` (the height follows the 100%): a picture was stretched on the phone while the browser preview looked right. Give a fixed width and height. In `GlassTabs` the glass lies UNDER the words; over them it blurs them into a grey patch. Glass can only be judged on a real iPhone.
- **Canvas nodes checked one by one (2026-12-25):** all 21 kinds in the bundled page against a stand-in server that refuses anything without the sign-in: adding media, typing, saving, sending and showing the result. Build 45 failed the media part, the code after it passes. Not a check on a real iPhone or with real makers.
- **ONE CONNECTED APP (2026-12-25, not in build 45):** moving between screens carries words, pictures, clip and settings through `src/lib/handoff.ts` (`handOver` / `takeHandoff`, one use, taken when the screen gets focus); refresh storage links with `withFreshLinks` from `pick-refresh.ts`. "Make a video" in a picture's details opens Video Studio with it as the start frame. Core's cards show what they made (`MadeCard` in `ChatView.tsx`). `canvas-page.ts` is rebuilt from the website's connected canvas. Checked in the browser preview with a stand-in server, not on a real iPhone or with real makers.

## Seven new models (2026-12-25, on at the server, not in build 46)
- Same models and switches as the webapp (its `docs/seven-models-status.md`): `video-models.ts`, `model-gates.ts`, `scene-options.ts` are copies of the webapp's. `GET /api/video/config` says which are on (`setGates`); until then none is listed, so an app that has them is safe with a server that does not.
- Nano Banana 3 extras (Upscale to 8K, Retouch mask, Layers, Layered SVG): `lib/nano3.ts` is a copy of the webapp's; `UpscalePanel` and `LayersPanel` in `tools/Panels.tsx`.
- List models with `pickerModels()`. Sound that always comes with the clip is the speaker symbol only, no words (owner). Scenes tab of Audio Studio: `SceneConsole.tsx`, `SceneTake.tsx`.

## Nothing worth copying is in the app (2026-12-26)
- Anyone who has the app can read what is in it. The picture tools and Eclone carried Eclipse's own wording; it is gone. A tool sends the person's choices as `recipe` (`src/lib/tools/recipe.ts`, a copy of the website's); the server words them and gives back a plain label. Re-run sends `againOf: <id>`.
- `src/lib/tools/*-prompt.ts`, `picture-tools.ts`, `nano3.ts` and `video-edit/presets.ts` are copies of the website's screen halves. Never copy anything from the website's `src/lib/instructions/`.
- `tests/no-secrets.test.ts` fails if that wording comes back, also through a rebuilt page. Canvas, ShotMap and the editor were rebuilt from the website on this date. Not in build 46: it still works, and what it sends is put away by the server. Needs an iOS build ("Push build").

## The prompt boxes (2026-12-29, owner: same box as the website; not in build 46)
- Image, Video, Audio and Design Studio share `src/components/Box.tsx` (the website's `BoxRow.tsx`): one row (+, the model, a few round icons, the settings icon, Atlas), Generate on its own row, everything else in the menu behind the settings icon. A new option goes into that menu, never onto the row. Lists open the phone's own list (`MenuPick`); what a model cannot do is greyed. Every size is the one of Core's box (`PromptDock.tsx`: 40 px buttons, 15 text), never bigger.
- In a `BoxMenu`, open another window only through `close(() => ...)`: the phone cannot open one window while another closes.
- Canvas nodes have the website's tidy layout too: `canvas-page.ts` rebuilt from the website at `91bb6ad4`. Tapping Atlas on a node opens the app's own panel.
- Checked in the browser preview, light and dark. Not seen on a real iPhone. Needs an iOS build ("Push build").

## Previs storyboard (2026-12-30, owner; the website's, PRs #540 to #544)
- `PrevisScreen.tsx`: the storyboard is one framed block, its scenes in one row that swipes (`board`), Save inside the frame. "Read the story" under every scene opens it wide; a long story scrolls in its own box (`testID="previs-story"`) with Close in sight. The picture of a built scene goes to that scene in the chat.
- Inspect, Save and Video Studio are icons on the left under a scene, without its name; "Film it" sits beside Inspect.
- A preview page must be wrapped in `AuthHeadersProvider`, or every picture stays blank.
- Checked in the browser preview. Not seen on a real iPhone. Needs an iOS build ("Push build").
