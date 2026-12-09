import { ATLAS_COMMANDS } from "./atlas-commands";

// The in-app manual. Each generative screen and each tool has its OWN entry, and a "?" on that screen or tool opens only that entry (/manual/<id>).
export type ManualItem = { name: string; text: string };
export type ManualEntry = { id: string; title: string; intro: string; items: ManualItem[] };

const ENTRIES: ManualEntry[] = [
  { id: "image", title: "Image Studio", intro: "Describe a picture and make it. Finished pictures go to this project's Gallery and to your Library.", items: [
    { name: "Prompt box", text: "Describe the shot. It grows as you type; Enter adds a new line, and Ctrl or Cmd + Enter sends. The icon at the top right of a long box opens a bigger editor." },
    { name: "+ (add a picture)", text: "Uploads a picture from your device to Assets and uses it as an ingredient when the model takes pictures." },
    { name: "Aspect ratio", text: "The shape of the picture. Auto follows the first picture you added as an ingredient." },
    { name: "Count", text: "How many pictures per run, 1 to 4. Each one is its own request and its own price." },
    { name: "Quality", text: "1K to 4K. Higher is sharper and costs more. Greyed when the model cannot make it." },
    { name: "Model", text: "Auto picks a good model for each picture. Choose one yourself from Popular or All models by maker. Models marked Soon are not available yet." },
    { name: "Ingredients", text: "Pictures that guide the result, numbered image 1, image 2 in the order you add them. Refer to them that way in your prompt. Drag to reorder." },
    { name: "Open canvas", text: "Starts a Canvas with your prompt already connected to a generator." },
    { name: "Fixed seed", text: "On models that support it, reuses a number so results are similar run to run (similar, never identical)." },
    { name: "Soul ID", text: "Only on Soul models: choose a character you trained and how strongly to use it." },
    { name: "Atlas", text: "Your creative partner. Switch him on, tap his ball to open his panel, and he can improve prompts and set this box for you." },
    { name: "Generate", text: "Makes the picture. The price shows on the button. While it runs you can leave: it keeps going." },
    { name: "Tool tray", text: "Appears under a finished picture: Edit, Variations, Upscale, Remove background, Relight, Change camera and Skin enhancer. Each makes a new picture and keeps the original, and each has its own ? with its own manual." },
    { name: "Details (i button)", text: "File facts, the prompt, the seed, Copy prompt, Download, Share and Stop sharing, Certificate." },
  ] },
  { id: "video", title: "Video Studio", intro: "Make a video clip from words, a picture, or a clip. Videos take minutes and keep making if you leave.", items: [
    { name: "Prompt box and +", text: "Describe the clip. The + adds a picture as an ingredient on models that take references, otherwise as the start frame." },
    { name: "Sound", text: "Switches generated sound on or off for models that make it." },
    { name: "Aspect ratio, length, quality", text: "Shape, seconds and resolution. Hidden or greyed when the chosen model cannot change them." },
    { name: "Model", text: "Pick a video model. What each one can do (start frame, end frame, reference clips, sounds) shows through the controls that are active." },
    { name: "Start frame / End frame", text: "The first and last picture of the clip." },
    { name: "Ingredients", text: "Reference pictures, reference clips (My videos) and reference sounds (My audio), numbered image 1, video 1 in the order added." },
    { name: "Motion", text: "Opens Motion + subject (copy a clip's movement onto a person) and ShotMap (a 3D camera planner). Each has its own manual." },
    { name: "Settings gear", text: "Fixed seed, Leave out (what to avoid), Prompt strength, and Multi-shot (up to 6 shots) on models that have them." },
    { name: "Atlas", text: "Switch him on for help with the prompt; he can also set this box." },
    { name: "Tool tray", text: "Appears with a clip in the preview: ShotMap, Relight, Editor and Upscale. Each has its own ? with its own manual." },
    { name: "A finished clip", text: "Details, Download, Share, Edit video, Add sound, and the Certificate medal." },
  ] },
  { id: "voice", title: "Audio Studio", intro: "Voices, sound effects, music and transcripts.", items: [
    { name: "Speak", text: "Turns a script into a voice. Choose a voice from the strip (All opens search), a model, speed and delivery tags that the model understands." },
    { name: "New voice", text: "Clone a voice from a short, clean recording (a consent box is required) or design one from a description." },
    { name: "Transcribe", text: "Record or upload audio and get text with times and speakers. Copy it or download subtitles (.srt)." },
    { name: "Effects", text: "Describe a sound effect; choose a length or Auto. Some models make several variants." },
    { name: "Music", text: "Describe a track; set the length and Instrumental." },
    { name: "Atlas", text: "Switch him on to help with scripts and sound descriptions; he can fill the box for the mode you are on." },
    { name: "Takes", text: "Everything you made, with play, Download, Delete (to the Bin) and the Certificate medal." },
  ] },
  { id: "design3d", title: "Design Studio: 3D", intro: "Make a 3D model (.glb) from one picture, several views of an object, or words.", items: [
    { name: "How to start", text: "One picture, several views (front, back, left, right) or words." },
    { name: "Model", text: "Pick a model. Each one lists what it can take and its price." },
    { name: "Colour and texture", text: "Makes the model coloured and textured instead of plain geometry." },
    { name: "More", text: "Extra detail, realistic materials, rig for animation (on models that support it) and the detail slider." },
    { name: "Open canvas", text: "Starts a Canvas with a 3D model node ready to use." },
    { name: "The finished model", text: "Turn it around, rename it, download it as .glb, or add it to ShotMap. The 3D tools chip opens the tools panel, which has its own ?." },
    { name: "Atlas", text: "Switch him on to describe the model you want and have the box filled." },
  ] },
  { id: "designmotion", title: "Design Studio: Motion", intro: "Describe an animated graphic (titles, explainers, logo reveals). The agent writes it, plays it live, and every change is a new version.", items: [
    { name: "Prompt box", text: "Say what the graphic should show, the exact words and numbers, the order of beats and the mood." },
    { name: "+ and Ingredients", text: "Add pictures (they appear as @1, @2 in the prompt) and your own finished video clips (up to 4)." },
    { name: "Settings", text: "Permissions (Ask first quotes sound parts and waits for approval; Auto approve starts them at once) and Defaults (which models and voice Atlas and the motion use)." },
    { name: "Aspect ratio and length", text: "Choose the shape for where it will be shown, and 5 to 60 seconds or Auto. Loop makes the end join the start." },
    { name: "Audio", text: "Sound effects, music and voiceover. Each is a real Audio Studio job, quoted before it starts." },
    { name: "Brand kit", text: "Colours, fonts, logos and notes the motion must use." },
    { name: "Templates", text: "Starting looks with previews." },
    { name: "Open a motion", text: "Pin a comment on a moment, ask for a change, compare versions, Remix, and Download as MP4 (1080p or 4K)." },
    { name: "Atlas", text: "Switch him on to help write the brief and make pictures or clips for the motion." },
  ] },
  { id: "canvas", title: "Canvas", intro: "A board of connected nodes for building a creative flow.", items: [
    { name: "Library", text: "Your canvases for this project: New canvas, Rename, Duplicate, Delete (Recently deleted keeps them to restore)." },
    { name: "Nodes", text: "Open the node list (N) and add Text prompt, Character, Product, Scene, Style, generators for images and video, Voiceover, Sound effects, Music, Image editor, Upscaler, Variations, 3D model, List, Group and Note." },
    { name: "Wires", text: "Drag from an output to a matching input. A generator only receives what is wired into its ports." },
    { name: "List node", text: "Runs the generator it feeds once per line, after you confirm the count and price." },
    { name: "Group", text: "Select nodes and press Group (Ctrl or Cmd + G) to frame and move them together." },
    { name: "Templates, Share, Comments, Settings", text: "Start from a template, share a read-only link, pin comments on nodes, and set helper lines, wire style and the mouse wheel." },
    { name: "Pan / Select, undo", text: "V selects and drags boxes, H pans; Ctrl or Cmd + Z undoes." },
  ] },
  { id: "treatment", title: "Treatment", intro: "Plan a video before you make it.", items: [
    { name: "Brief", text: "Give it what you have (text, Word, PDF, links, pictures) and it pulls out goals, audience and gaps." },
    { name: "Concept", text: "Shape and challenge an idea." },
    { name: "Guide", text: "It asks one question at a time." },
    { name: "Plan card", text: "Title, idea, audience, goal, tone, look, structure and notes fill in as you talk. Copy it, start over, or Continue to prompts." },
  ] },
  { id: "prompts", title: "Prompts", intro: "A prompt engineer for pictures and video.", items: [
    { name: "Engines", text: "AI Master Engine (image prompts), Kling 4 UGC and Seedance 2.5 (video prompts)." },
    { name: "Answers", text: "Each prompt comes in its own block with a copy button and Use in Image Studio or Video Studio." },
    { name: "Edit and retry", text: "The pencil under your message edits and resends it; the arrow asks again." },
  ] },
  { id: "core", title: "Core", intro: "Your creative computer: a chat that can make pictures, run skills, remember things and send finished work to apps.", items: [
    { name: "Model chip", text: "Eclipse Lite, Pro or Max. Bigger thinks harder and costs more credits per reply." },
    { name: "Skills", text: "Ready-made playbooks (product shoot, lookbook, UGC ad and more). Run opens a chat that follows one." },
    { name: "Tools", text: "Things Core can build or run for you, like the Video editor." },
    { name: "Memory", text: "Facts Core keeps about you and your brand, by topic. Import from other assistants or add your own notes." },
    { name: "Connectors", text: "Telegram, Slack and other apps. Core never sends by itself: it shows a card and you press Send." },
    { name: "+ , mic, read aloud", text: "Attach pictures or documents, dictate, and have a reply read out." },
    { name: "History", text: "Open or delete earlier chats." },
  ] },
  { id: "shotmap", title: "ShotMap", intro: "A 3D camera planner. Build a rough set, direct the camera, then make a guide clip that the video model follows.", items: [
    { name: "Start screen", text: "Start from a prompt, a picture, a video, or nothing, or pick a template (street, living room, mountain summit, boat) or one of your saved scenes." },
    { name: "Compose", text: "Build the set: Add people, objects, cameras and shapes; move, rotate and scale them (W, E, R). The list on the left shows everything; drag to group." },
    { name: "Shoot", text: "Look through the camera. Set style, frame, lens and depth, and take a still of the view." },
    { name: "Motion: Keyframes", text: "A timeline: add a keyframe where the camera should be, choose the easing, cut shots. Enter camera lets you fly the view yourself." },
    { name: "Motion: Moves", text: "Pick a move (Dolly, Truck, Crane, Orbit, Pan, Tilt, Hero, Look), optionally stack a second one, and set Rotate, Vertical, Distance, Speed, Lens, Length and shake." },
    { name: "Use video", text: "Records the guide clip and sends it to Video Studio with the prompt, ratio and length set. You press Generate there." },
    { name: "Atlas", text: "Switch him on and describe a camera move or a change to the set in words." },
  ] },

  // The tools
  { id: "edit", title: "Image editor", intro: "Change a picture with words or by painting over part of it. Every change is a new version and the original stays.", items: [
    { name: "Edit: Prompt", text: "Describe the change for the whole picture and make it." },
    { name: "Edit: Visual pins", text: "Drop pins on the picture and say what each one should become." },
    { name: "Retouch: Replace", text: "Select an area and describe what should appear there. Only that area changes; everything outside it stays identical." },
    { name: "Retouch: Erase", text: "Select an area and remove what is in it." },
    { name: "Brush, Lasso, Click", text: "Three ways to select: paint it, draw round it, or click an object and it is selected by colour." },
    { name: "Undo, redo, clear selection", text: "Step back through selections, or clear the selection to start again." },
    { name: "Versions", text: "The timeline shows every version. Keep the one you want; the others you made in this session go to the Bin." },
  ] },
  { id: "variations", title: "Variations", intro: "One picture in, a set of controlled versions out, in a grid you choose.", items: [
    { name: "Reframe", text: "The same picture from other perspectives you choose." },
    { name: "Storyboard", text: "A set of scenes with the same subject. Auto writes the scenes for you; or write one scene per line." },
    { name: "People", text: "The same picture with other expressions, or other people. You confirm the picture is yours or the person agreed." },
    { name: "Custom", text: "Describe the variations you want." },
    { name: "Grid", text: "How many versions to make. Each one is its own picture with its own price, and a contact sheet is made from them." },
    { name: "Results", text: "Open any version, keep one, or download the set as a zip." },
  ] },
  { id: "upscale", title: "Upscale (picture)", intro: "A sharper, higher-resolution copy of the picture. The original stays.", items: [
    { name: "Auto, Faithful, Creative", text: "Auto chooses for you. Faithful keeps the picture as it is. Creative adds new detail." },
    { name: "2x or 4x", text: "How much bigger the picture becomes. From and To show the sizes." },
    { name: "Creativity", text: "For Creative: how much new detail it may invent. Lower stays closer to the original." },
    { name: "Price", text: "Shown on the button before you start." },
  ] },
  { id: "upscalevideo", title: "Upscale (video)", intro: "A sharper, higher-resolution copy of the clip. The original stays.", items: [
    { name: "Resolution", text: "Choose 1080p or 4K. Longer and larger clips cost more." },
    { name: "Price", text: "Shown on the button before you start. The new clip lands in your Gallery and Library." },
  ] },
  { id: "relight", title: "Relight (picture)", intro: "The same picture, lit from somewhere else. The original stays.", items: [
    { name: "Light preview", text: "Drag the lights round the picture to place them." },
    { name: "Quick select", text: "One-tap positions for the light." },
    { name: "Light settings", text: "Up to three lights, each with its own colour, Rotate, Elevation and Intensity. The tabs 1, 2, 3 switch between them; + adds one and the cross removes the chosen one." },
    { name: "Quality and images", text: "Pick the quality and how many versions to make." },
    { name: "Note", text: "Add a note such as soft shadows. The price shows on the button." },
  ] },
  { id: "relightvideo", title: "Relight (video)", intro: "Re-light a finished clip. The length and the movement are kept; only the light changes.", items: [
    { name: "Light preview", text: "A still from your clip. Drag the lights round it to place them." },
    { name: "Light settings", text: "Up to three lights with their own colour, Rotate, Elevation and Intensity." },
    { name: "Quality", text: "The resolution of the new clip." },
    { name: "Result", text: "A new clip appears in your Gallery; the original stays. Video models can drift a little, so check the result." },
  ] },
  { id: "camera", title: "Change camera", intro: "The same picture from a new camera position. The original stays.", items: [
    { name: "Camera preview", text: "Drag the camera round the picture in 3D." },
    { name: "Quick select", text: "Close-up, Wide shot, Low angle, High angle, Top-down, Side profile and From behind." },
    { name: "Camera settings", text: "Rotate, Vertical and Zoom. The tabs let you make several cameras at once." },
    { name: "Quality and note", text: "Choose the quality and add an optional note such as keep the sunglasses on. The price shows on the button." },
  ] },
  { id: "skin", title: "Skin enhancer", intro: "Natural, realistic skin on the same portrait. The original stays.", items: [
    { name: "Version", text: "Faithful keeps the portrait as it is; Flexible adds a preset to optimise for." },
    { name: "Optimized for", text: "With Flexible: the kind of portrait you are enhancing." },
    { name: "Skin detail, Sharpen, Smart grain", text: "Sliders for how much skin texture, sharpening and natural grain to add. Skin detail applies to Faithful." },
    { name: "Quality and note", text: "Choose the quality and add a note such as keep the freckles. The price shows on the button." },
  ] },
  { id: "tools3d", title: "3D tools", intro: "View options, size and detail, and downloads for the model in the preview.", items: [
    { name: "Wireframe", text: "Shows only the edges the model is built from." },
    { name: "Grid, Light, Background", text: "The floor grid, brighter light, and the background (dark, light or studio)." },
    { name: "Picture", text: "Saves a picture of the angle you are looking from." },
    { name: "Info", text: "Number of faces and parts, and the size." },
    { name: "Download as", text: "GLB, OBJ, STL or USDZ." },
    { name: "Coming soon", text: "Retexture, Remesh, Animate and Versions are not available yet." },
  ] },
  { id: "videoeditor", title: "Video editor", intro: "Cut, join, add titles and sound on a timeline. It exports on your own device and costs no credits.", items: [
    { name: "Aspect", text: "16:9, 9:16, 1:1 or 4:5 for the finished video." },
    { name: "Add", text: "Add clips, pictures and sounds from your Library or your device." },
    { name: "Title", text: "Adds text. Choose its size, position and colour." },
    { name: "Split, Duplicate, Delete", text: "Work on the selected piece of the timeline." },
    { name: "Drag", text: "Drag a piece to reorder it, or drag its edge to trim it." },
    { name: "Volume, speed, fades", text: "Per piece: volume, speed from 0.25x to 4x, and fade in and out." },
    { name: "Undo, redo, zoom", text: "Step back and forward, and zoom the timeline." },
    { name: "Save to Library", text: "Exports an MP4 and saves it as a new video." },
  ] },
  { id: "eclone", title: "Eclone", intro: "Changes what is in a video you made and keeps its performance: swap, recast, new place or restyle.", items: [
    { name: "Choose the clip", text: "Pick your own finished video in Ingredients, then choose Eclone in the Motion chip." },
    { name: "Preset", text: "The kind of change to make." },
    { name: "Who or what", text: "Fill the slots the preset asks for, and optionally add one more sentence." },
    { name: "Draft, then final", text: "A 480p draft is made first so you can judge it; you then make the 1080p final or drop it." },
    { name: "New sound", text: "By default the original sound is kept. Switch this on to get new sound instead." },
    { name: "Check", text: "A review of the draft is shown with a contact sheet when it is ready." },
  ] },
  { id: "atlas", title: "Atlas", intro: "Your creative partner. Switch him on, tap his ball to open his panel, and tell him what you are making. Type / in his box to see the commands and what each one does.", items: [
    { name: "Opening his panel", text: "Tap his ball. The ? beside his name opens this page, and the clock opens your earlier chats and plans." },
    { name: "Using a command", text: "Type / in his box, pick a command from the list, then add your own words after it. Each command gives him one kind of work to do; he still asks before he spends credits." },
    ...ATLAS_COMMANDS.map((c) => ({ name: `/${c.id}`, text: c.hint })),
  ] },
];

export const MANUAL: Record<string, ManualEntry> = Object.fromEntries(ENTRIES.map((e) => [e.id, e]));

/** The manual entry for a generative screen, or "" for a screen with no generative features (it gets no "?"). */
export function sectionFor(pathname: string | null): string {
  const seg = (pathname ?? "").split("/")[1] ?? "";
  const map: Record<string, string> = { create: "image", generate: "video", voice: "voice", canvas: "canvas", treatment: "treatment", prompts: "prompts", connect: "core" };
  return map[seg] ?? "";
}
