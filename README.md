# MobileApps
## Notes 2026-12-19 (newest facts win; the webapp's CLAUDE.md has the full history)
- Upload pop-up is a rounded card with Photo Library, Take Photo or Video, Choose Files, matching the webapp (`eclipse/src/components/PlusMenu.tsx`, commit 68b9600; replaces the earlier Camera-first order).
- Uploads inside prompt boxes: 80 pt rounded tiles with a corner close button, no number tags (`eclipse/src/components/AttachTile.tsx`, commit cbd36fa).
- Relight and Change Camera: the picture is downloaded with `downloadFileAsync` and passed to the scene as a data address (commit 5d35400). On the phone the picture still shows as a plain grey card: the scene's texture loader fails silently, most likely because the full-size picture is too large as a data address. The webapp passes a 480 px thumbnail URL (`/api/generations/<id>/thumb`) instead. NOT fixed yet.
- Stage touch: a touch on the stage locks the sheet's scrolling (commit 6241028). Not verified on the phone.
- Canvas: the app's canvas is the webapp's canvas bundled into `eclipse/src/generated/canvas-page.ts` (`node scripts/build-canvas.mjs`). The x1.3 text enlargement was removed (d590c32) and text now wraps inside cards (7307ca0). Not verified on the phone.
