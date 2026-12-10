// Slash commands for Atlas: typing "/" in his chat field lists them; sending "/voicelock ..." loads that skill for the reply.
// Browser-safe (no server imports): the menu reads the list, agent-turn.ts reads `commandOf` and forces the skill.
export type AtlasCommand = { id: string; label: string; hint: string; force: string; start: string; group?: "director" };

export const ATLAS_COMMANDS: AtlasCommand[] = [
  { id: "voicelock", label: "Voice lock", hint: "One consistent voice for a character across shots", force: "voiceLock", start: "Character Voice Lock: begin with Step 0 and ask only what is missing." },
  { id: "seedance", label: "Seedance director", hint: "Storyboards and Seedance 2.5 prompts", force: "director", start: "Seedance director: start the intake." },
  { id: "fashion", label: "Fashion campaign", hint: "Concept, styling and hero prompts for a campaign", force: "fashion", start: "Fashion Campaign Director: build the campaign from what I give you." },
  { id: "ugc", label: "UGC ads", hint: "Creator-style ads, hooks and a test plan", force: "ugc", start: "UGC ad craft: start with the six answers you need." },
  { id: "productvideo", label: "Product video", hint: "A creator-style product video, one Seedance prompt", force: "productVideo", start: "Product Video Craft: start the steps." },
  { id: "addmotion", label: "Add motion", hint: "Bring a still picture to life", force: "addMotion", start: "Add Motion Craft: help me animate my picture." },
  { id: "ads", label: "Ad copy", hint: "Headlines, hooks and ad visuals", force: "ads", start: "Ad Creative Director: help me with my ad." },
  { id: "cinema", label: "Cinema craft", hint: "Lens, camera, light and shot types", force: "cinema", start: "Cinema Craft: help me shape the look and camera." },
  { id: "director", label: "Fix my video", hint: "Why a video drifts, morphs or looks fake", force: "directorCraft", start: "Director Craft: help me find what is wrong and the cheapest fix." },
  { id: "shortform", label: "Short-form", hint: "Hooks, structure and pacing for short videos", force: "shortForm", start: "Short-form craft: help me write and structure it." },
  { id: "screenplay", label: "Screenplay", hint: "Scenes, dialogue and story", force: "screenCraft", start: "Screenwriting craft: help me with the story." },
  { id: "brainstorm", label: "Brainstorm", hint: "Shape a rough idea with questions", force: "brainstorm", start: "Brainstorm craft: ask me one open question at a time." },
  { id: "production", label: "Production pack", hint: "Logline, shot list, budget and schedule", force: "production", start: "Production pack craft: build a pack from my idea." },
  { id: "explainer", label: "3D explainer short", hint: "Hook, script table and a build plan for a voxel-style explainer", force: "explainer", start: "3D explainer short: help me plan it, step by step." },
  { id: "motion", label: "Motion film", hint: "Launch films, explainers and motion graphics", force: "motionCraft", start: "Motion film craft: help me plan it." },
  { id: "template", label: "Video to template", hint: "Turn a reference video's style into a template", force: "styleTemplate", start: "Reference video to template: start with my reference." },
  { id: "documentary", label: "Documentary", hint: "Interviews, b-roll and archival", force: "documentary", start: "Documentary craft: help me plan it." },
  { id: "marketing", label: "Marketing copy", hint: "Landing pages, captions and launches", force: "marketing", start: "Marketing copy craft: help me write it." },
  { id: "creator", label: "Creator channel", hint: "Grow a channel or sell digital products", force: "creator", start: "Creator channel craft: help me plan it." },
  { id: "breakdown", label: "Breakdown", hint: "Take a video apart shot by shot and plan its remake", force: "breakdown", start: "Video Breakdown Craft: find the video, take it apart shot by shot, and tell me how it was made." },
  { id: "performance", label: "Performance", hint: "Believable people: gesture, gaze, timing, listening", force: "performance", start: "Performance Craft: build the characters and write the performance directions." },
  { id: "direct", label: "Direct", hint: "Cinematic director: scene, first frame, take review", force: "cinematicDirector", start: "Cinematic Director: direct the scene and write the prompt." },
  { id: "lens", label: "Anamorphic look", hint: "Character sheets, lens and lighting plates, and Seedance locks for a blockbuster look", force: "lens", start: "Anamorphic blockbuster look: tell me the scene and what we are making: a character sheet, a location plate, a lighting plate, or a Seedance prompt." },
  { id: "builtshot", label: "Built shot", hint: "Picture first, then a polished animated shot: callouts, x-ray, charts, widgets, logo and type reveals", force: "builtShot", start: "Built shot craft: tell me the shot and any reference picture, and I will start with the one frame to approve." },
  { id: "transcribe", label: "Transcribe", hint: "Hear a video: verbatim transcript, lyrics, music and sound effects", force: "transcribe", start: "Transcribe: tell me which video, and whether you want the words, the music and effects, or both." },
  { id: "reanimate", label: "Reanimate", hint: "Clone a motion from a site, video or gif and check it matches", force: "reanimate", start: "Reanimate: tell me the motion to clone, where it goes, and how exact it must be." },
  { id: "reverse", label: "Reverse a video", hint: "Turn a reference clip into a shot table and prompts", force: "reverse", start: "Reverse a video: show me the clip and I will break it down." },
  { id: "mimic", label: "Mimic a short", hint: "Same structure as a video that worked, new topic", force: "mimic", start: "Mimic a short: show me the reference and tell me your topic." },
  { id: "deconstruct", label: "How was it made", hint: "Pacing, visual system and motion of a video, with a recreation recipe", force: "deconstruct", start: "Production deconstructor: show me the video." },
  { id: "bodymotion", label: "Body motion", hint: "Write walking, running and object interactions as pose beats", force: "bodyMotion", start: "Body motion craft: describe the action and I will write it as beats." },
  { id: "scout", label: "Scout", hint: "Find real locations and plan the shots", force: "locationScout", start: "Location Scout: find the setting and plan the shots." },
  { id: "dop", label: "Atlas DOP", hint: "Director of photography: break a picture or idea into shots", force: "scene", start: "Atlas DOP: break it into shots." },
  { id: "spielberg", label: "Steven Spielberg", hint: "Direct in the style of Steven Spielberg", force: "lens:spielberg", start: "Director lens, Steven Spielberg: ask what I want to make, then write it in that style.", group: "director" },
  { id: "hitchcock", label: "Alfred Hitchcock", hint: "Direct in the style of Alfred Hitchcock", force: "lens:hitchcock", start: "Director lens, Alfred Hitchcock: ask what I want to make, then write it in that style.", group: "director" },
  { id: "kubrick", label: "Stanley Kubrick", hint: "Direct in the style of Stanley Kubrick", force: "lens:kubrick", start: "Director lens, Stanley Kubrick: ask what I want to make, then write it in that style.", group: "director" },
  { id: "kurosawa", label: "Akira Kurosawa", hint: "Direct in the style of Akira Kurosawa", force: "lens:kurosawa", start: "Director lens, Akira Kurosawa: ask what I want to make, then write it in that style.", group: "director" },
  { id: "scorsese", label: "Martin Scorsese", hint: "Direct in the style of Martin Scorsese", force: "lens:scorsese", start: "Director lens, Martin Scorsese: ask what I want to make, then write it in that style.", group: "director" },
  { id: "fellini", label: "Federico Fellini", hint: "Direct in the style of Federico Fellini", force: "lens:fellini", start: "Director lens, Federico Fellini: ask what I want to make, then write it in that style.", group: "director" },
  { id: "bergman", label: "Ingmar Bergman", hint: "Direct in the style of Ingmar Bergman", force: "lens:bergman", start: "Director lens, Ingmar Bergman: ask what I want to make, then write it in that style.", group: "director" },
  { id: "tarkovsky", label: "Andrei Tarkovsky", hint: "Direct in the style of Andrei Tarkovsky", force: "lens:tarkovsky", start: "Director lens, Andrei Tarkovsky: ask what I want to make, then write it in that style.", group: "director" },
  { id: "wkw", label: "Wong Kar-wai", hint: "Direct in the style of Wong Kar-wai", force: "lens:wong_kar_wai", start: "Director lens, Wong Kar-wai: ask what I want to make, then write it in that style.", group: "director" },
  { id: "nolan", label: "Christopher Nolan", hint: "Direct in the style of Christopher Nolan", force: "lens:nolan", start: "Director lens, Christopher Nolan: ask what I want to make, then write it in that style.", group: "director" },
  { id: "villeneuve", label: "Denis Villeneuve", hint: "Direct in the style of Denis Villeneuve", force: "lens:villeneuve", start: "Director lens, Denis Villeneuve: ask what I want to make, then write it in that style.", group: "director" },
  { id: "fincher", label: "David Fincher", hint: "Direct in the style of David Fincher", force: "lens:fincher", start: "Director lens, David Fincher: ask what I want to make, then write it in that style.", group: "director" },
  { id: "refn", label: "Nicolas Winding Refn", hint: "Direct in the style of Nicolas Winding Refn", force: "lens:refn", start: "Director lens, Nicolas Winding Refn: ask what I want to make, then write it in that style.", group: "director" },
  { id: "bigan", label: "Bi Gan", hint: "Direct in the style of Bi Gan", force: "lens:bi_gan", start: "Director lens, Bi Gan: ask what I want to make, then write it in that style.", group: "director" },
  { id: "zhang", label: "Zhang Yimou", hint: "Direct in the style of Zhang Yimou", force: "lens:zhang_yimou", start: "Director lens, Zhang Yimou: ask what I want to make, then write it in that style.", group: "director" },
  { id: "hou", label: "Hou Hsiao-hsien", hint: "Direct in the style of Hou Hsiao-hsien", force: "lens:hou_hsiao_hsien", start: "Director lens, Hou Hsiao-hsien: ask what I want to make, then write it in that style.", group: "director" },
  { id: "park", label: "Park Chan-wook", hint: "Direct in the style of Park Chan-wook", force: "lens:park_chan_wook", start: "Director lens, Park Chan-wook: ask what I want to make, then write it in that style.", group: "director" },
  { id: "malick", label: "Terrence Malick", hint: "Direct in the style of Terrence Malick", force: "lens:malick", start: "Director lens, Terrence Malick: ask what I want to make, then write it in that style.", group: "director" },
  { id: "mann", label: "Michael Mann", hint: "Direct in the style of Michael Mann", force: "lens:michael_mann", start: "Director lens, Michael Mann: ask what I want to make, then write it in that style.", group: "director" },
  { id: "coen", label: "the Coen brothers", hint: "Direct in the style of the Coen brothers", force: "lens:coen_brothers", start: "Director lens, the Coen brothers: ask what I want to make, then write it in that style.", group: "director" },
];

/** The command a message starts with ("/voicelock make my knight speak"), if any. */
export function commandOf(text: string): AtlasCommand | null {
  const m = /^\s*(?:@atlas\s+)?\/([a-z]+)\b/i.exec(text);
  return m ? ATLAS_COMMANDS.find((c) => c.id === m[1].toLowerCase()) ?? null : null;
}
/** Commands whose name starts with what is typed after the slash. */
export function matchCommands(typed: string): AtlasCommand[] {
  const m = /^\/([a-z]*)$/i.exec(typed.trimStart());
  if (!m) return [];
  const q = m[1].toLowerCase();
  return ATLAS_COMMANDS.filter((c) => c.id.startsWith(q) || c.label.toLowerCase().includes(q));
}
