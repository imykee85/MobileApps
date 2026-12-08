// The built-in skills and tools (the same lists as the web app's src/lib/skills.ts and tools.ts), with the message each one starts a Core chat with.
export type Skill = { id: string; name: string; blurb: string; minutes: number; image: string };
export const SKILLS: Skill[] = [
  { id: "product", name: "Product photoshoot", blurb: "Turn one product photo into a set of polished campaign shots.", minutes: 4, image: "/skills/product.jpg" },
  { id: "interior", name: "Interior styling", blurb: "Restyle a room in several looks while keeping the layout.", minutes: 5, image: "/skills/interior.jpg" },
  { id: "short", name: "Short product video", blurb: "A vertical clip for socials, from a single prompt and a photo.", minutes: 8, image: "/skills/short.jpg" },
  { id: "fashion", name: "Fashion lookbook", blurb: "Editorial looks with a consistent model and wardrobe.", minutes: 6, image: "/skills/fashion.jpg" },
  { id: "portrait", name: "Portrait shoot", blurb: "Studio-quality portraits of one person across several styles.", minutes: 4, image: "/skills/portrait.jpg" },
  { id: "campaign", name: "Brand campaign", blurb: "A full set of matching visuals and clips for a launch.", minutes: 12, image: "/skills/campaign.jpg" },
  { id: "ugc", name: "UGC ad loop", blurb: "Hooks, one locked presenter and a clip plan for creator-style ads.", minutes: 10, image: "/skills/ugc.jpg" },
  { id: "explainer", name: "3D explainer short", blurb: "A vertical 3D explainer with big counters and two-word captions.", minutes: 20, image: "/skills/explainer.jpg" },
  { id: "sheet", name: "Character sheet", blurb: "One character from every angle, with close-ups and expressions.", minutes: 5, image: "/skills/sheet.jpg" },
  { id: "model", name: "Create a model", blurb: "A matched headshot and full-body picture of a consistent model.", minutes: 5, image: "/skills/model.jpg" },
  { id: "packshot", name: "Packshot", blurb: "A clean studio packshot of your product.", minutes: 4, image: "/skills/packshot.jpg" },
  { id: "scene-product", name: "Product in a scene", blurb: "Place your product into a scene you like.", minutes: 5, image: "/skills/scene-product.jpg" },
  { id: "model-product", name: "Model with product", blurb: "Your model, holding your product, in a reference scene.", minutes: 6, image: "/skills/model-product.jpg" },
];
export const skillStart = (s: Skill) => `Use the skill "${s.name}" (id: ${s.id}). Ask me only what you need to begin.`;

export type Tool = { id: string; name: string; blurb: string; image: string; start: string };
export const TOOLS: Tool[] = [
  { id: "drama", name: "Micro drama", blurb: "Short scripted scenes with the same characters from episode to episode.", image: "/tools/drama.jpg", start: "Plan a short scripted micro drama with recurring characters and render key frames for the first scene." },
  { id: "story", name: "Storyboard", blurb: "Turn a script into a frame-by-frame board you can review.", image: "/tools/story.jpg", start: "Turn my script into a storyboard. I will paste the script next; plan the frames and render them." },
  { id: "thumb", name: "Thumbnail maker", blurb: "Scroll-stopping thumbnails for your videos in a few taps.", image: "/tools/thumb.jpg", start: "Help me make a thumbnail for my video. Ask what the video is about, then make three options." },
  { id: "edit", name: "Video editor", blurb: "Cut, join, caption and reframe your own videos for Reels, TikTok or YouTube.", image: "/tools/edit.jpg", start: "Help me edit my video. Ask which one, then what to change." },
];
