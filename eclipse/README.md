# Eclipse (mobile)

The Eclipse iPhone and Android app, built with Expo (SDK 58) and Expo Router. The server is the existing Eclipse web app (`CosmosLabs-Eclipse-Studio`): this app only calls its API, signed with the Clerk session token.

## Run it
```bash
cd eclipse
cp .env.example .env      # then paste the Clerk publishable key (the same one the website uses)
npm install
npx expo start            # scan the QR code with Expo Go
```
Expo Go works for what exists today (sign-in, tabs, API calls). Anything with its own native code later (camera, push, video) needs a development build: `npx eas-cli@latest build --profile development`.

## What exists
- Email and password sign-up and sign-in with the emailed code (`src/app/(auth)`), session kept in the device's secure store.
- The four tabs: Home, Create, Library, Core (`src/app/(tabs)`). Home shows the credit balance from `GET /api/credits` to prove the connection.
- `src/lib/api.ts`: `useApi()` adds `Authorization: Bearer <session token>` to every call.
- `src/theme.ts`: Eclipse's real light and dark colours.

## Rules
- Credits and plans are sold on the website only (Apple's in-app purchase is not used). The app may show the balance and link out to the web checkout, but must not show a buy button or a price next to a buy action. Check Apple's current link-out rules before launch.
- Never commit `.env`. Use `npx expo install <package>` (not `npm add`) so versions match the SDK.
- Run `npx tsc --noEmit` and `npx expo lint` before pushing.

## Not built yet
Dashboard, Image Studio, Gallery and Library, Video and Audio Studio, Core chat, Settings, Sign in with Apple, push notifications. Canvas, ShotMap, Design Studio and the editors will open in a web view first.
