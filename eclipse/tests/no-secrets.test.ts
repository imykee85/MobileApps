import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";

// Whatever is in the app can be read by anyone who has it. The app sends the person's choices (src/lib/tools/recipe.ts); how Eclipse words a request is on the server. These are openings and closings of
// that wording, so a copied file or a page bundled from an old website is caught before a build.
const WORDING = [/Keep the subject, face, hair, outfit/, /Keep the subject, its identity and details/, /Keep exactly the same person: the same face shape/, /Change only what is asked\. Do not change anything else/, /Remove the background of image 1 completely/, /Recreate image 1 at a higher resolution/, /character design reference sheet of this one/, /rough grey 3D blockout seen through/, /Decompose this image into/, /Expand image 1 to the new aspect ratio/, /Keep absolutely everything exactly the same, frame for frame/, /You are Atlas/, /You are Kling 4 Prompt Architect/, /You are AI Image Master Engine/, /Goal: a set of polished campaign shots/];
test("nothing in the app holds Eclipse's own instructions", () => {
  const files = execSync("git ls-files -co --exclude-standard src scripts modules assets").toString().trim().split("\n").filter((f) => /\.(tsx?|m?js|json|html|swift)$/.test(f));
  assert.ok(files.length > 50);
  for (const f of files) { const s = readFileSync(f, "utf8"); for (const w of WORDING) assert.doesNotMatch(s, w, f); }
});
