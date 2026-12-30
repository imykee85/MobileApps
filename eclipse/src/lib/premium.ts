// Premium collections (owner 2026-11-02): the crowned cards on the dashboard. Each opens a page like Motion graphics: a grid of the owner's pictures and
// videos, and for every one the prompt behind it. The pictures and videos are visible to everyone; the PROMPTS are only given to Growth and Scale
// (feature "premium" in access-table.ts): they live in premium-prompts.ts, which only the server reads, and come through GET /api/premium/<slug>/<id>.
// TO ADD CONTENT: put the file in public/premium/<slug>/, add an entry to `premiumItems[<slug>]` below and the prompt to `premiumPrompts` under "<slug>/<id>".
export type PremiumItem = {
  id: string;          // unique inside its collection, lowercase letters, digits and hyphens
  title: string;
  kind: "image" | "video";
  src: string;         // /premium/<slug>/<file>
  poster?: string;     // a picture for a video
  ratio?: string;      // width / height, e.g. "4 / 5" (default "4 / 5")
  model?: string;      // the model it was made with, shown on its page
};

export type PremiumCollection = { slug: string; name: string; blurb: string };

export const PREMIUM_COLLECTIONS: PremiumCollection[] = [
  { slug: "art-direction", name: "Art Direction", blurb: "Art-directed images with the prompts behind them." },
  { slug: "portraits", name: "Portraits", blurb: "Portraits with the prompts behind them." },
  { slug: "interiors", name: "Interiors", blurb: "Interior images with the prompts behind them." },
  { slug: "product-shots", name: "Product shots", blurb: "Product images with the prompts behind them." },
  { slug: "beauty-shots", name: "Beauty shots", blurb: "Beauty images with the prompts behind them." },
  { slug: "filmmaking", name: "Filmmaking", blurb: "Cinematic clips with the prompts behind them." },
  { slug: "influencer-marketing", name: "Influencer Marketing", blurb: "Influencer-style clips with the prompts behind them." },
  { slug: "photography", name: "Photography", blurb: "Photographic looks with the prompts behind them." },
  { slug: "illustration", name: "Illustration", blurb: "Illustration looks with the prompts behind them." },
];

export const premiumItems: Record<string, PremiumItem[]> = {
  "art-direction": [
    { id: "veil-and-gold", title: "Veil and gold", kind: "image", src: "/premium/art-direction/veil-and-gold.jpg", ratio: "20 / 19" },
    { id: "painted-tulip", title: "Painted tulip", kind: "image", src: "/premium/art-direction/painted-tulip.jpg", ratio: "20 / 19" },
    { id: "glowing-orb", title: "Glowing orb", kind: "image", src: "/premium/art-direction/glowing-orb.jpg", ratio: "20 / 19" },
    { id: "sunlit-float", title: "Sunlit float", kind: "image", src: "/premium/art-direction/sunlit-float.jpg", ratio: "20 / 19" },
  ],
  "portraits": [
    { id: "resting-gold", title: "Resting on folded arms", kind: "image", src: "/premium/portraits/resting-gold.jpg", ratio: "20 / 19" },
    { id: "fade-and-goatee", title: "Fade and goatee", kind: "image", src: "/premium/portraits/fade-and-goatee.jpg", ratio: "20 / 19" },
    { id: "over-the-shoulder", title: "Over the shoulder", kind: "image", src: "/premium/portraits/over-the-shoulder.jpg", ratio: "20 / 19" },
    { id: "slicked-and-freckled", title: "Slicked and freckled", kind: "image", src: "/premium/portraits/slicked-and-freckled.jpg", ratio: "20 / 19" },
  ],
  "interiors": [
    { id: "rippled-wood-hall", title: "Rippled wood hall", kind: "image", src: "/premium/interiors/rippled-wood-hall.jpg", ratio: "20 / 19" },
    { id: "morning-in-red", title: "Morning in the red chair", kind: "image", src: "/premium/interiors/morning-in-red.jpg", ratio: "20 / 19" },
    { id: "sunken-listening-room", title: "Sunken listening room", kind: "image", src: "/premium/interiors/sunken-listening-room.jpg", ratio: "20 / 19" },
    { id: "quiet-boucle", title: "Quiet boucle", kind: "image", src: "/premium/interiors/quiet-boucle.jpg", ratio: "20 / 19" },
  ],
  "product-shots": [
    { id: "peel-serum", title: "Face peel serum", kind: "image", src: "/premium/product-shots/peel-serum.jpg", ratio: "20 / 19" },
    { id: "sport-shields", title: "Sport shields", kind: "image", src: "/premium/product-shots/sport-shields.jpg", ratio: "20 / 19" },
    { id: "gummy-bite", title: "Gummy bite", kind: "image", src: "/premium/product-shots/gummy-bite.jpg", ratio: "20 / 19" },
    { id: "glow-berry-mist", title: "Glow Berry mist", kind: "image", src: "/premium/product-shots/glow-berry-mist.jpg", ratio: "20 / 19" },
  ],
  "beauty-shots": [
    { id: "crimson-liner", title: "Crimson glitter liner", kind: "image", src: "/premium/beauty-shots/crimson-liner.jpg", ratio: "20 / 19" },
    { id: "pink-blush-stick", title: "Pink blush stick", kind: "image", src: "/premium/beauty-shots/pink-blush-stick.jpg", ratio: "20 / 19" },
    { id: "copper-glow-smile", title: "Copper glow smile", kind: "image", src: "/premium/beauty-shots/copper-glow-smile.jpg", ratio: "20 / 19" },
    { id: "three-tones", title: "Three skin tones", kind: "image", src: "/premium/beauty-shots/three-tones.jpg", ratio: "20 / 19" },
  ],
  "photography": [
    { id: "horses-at-dusk", title: "Photographer and horses", kind: "image", src: "/premium/photography/horses-at-dusk.jpg", ratio: "1 / 1" },
    { id: "face-to-reflection", title: "Face to reflection", kind: "image", src: "/premium/photography/face-to-reflection.jpg", ratio: "1 / 1" },
    { id: "behind-the-curtain", title: "Behind the curtain", kind: "image", src: "/premium/photography/behind-the-curtain.jpg", ratio: "1 / 1" },
    { id: "paper-floor", title: "Paper on the carpet", kind: "image", src: "/premium/photography/paper-floor.jpg", ratio: "1 / 1" },
    { id: "floating-in-black", title: "Floating in black", kind: "image", src: "/premium/photography/floating-in-black.jpg", ratio: "9 / 16" },
    { id: "lift-mirror", title: "Mirror in the lift", kind: "image", src: "/premium/photography/lift-mirror.jpg", ratio: "1 / 1" },
    { id: "golden-hour-coat", title: "Golden hour coat", kind: "image", src: "/premium/photography/golden-hour-coat.jpg", ratio: "1 / 1" },
    { id: "sequins-on-chair", title: "Sequins on a chair", kind: "image", src: "/premium/photography/sequins-on-chair.jpg", ratio: "1 / 1" },
    { id: "cathedral-steps", title: "Low angle at the cathedral", kind: "image", src: "/premium/photography/cathedral-steps.jpg", ratio: "1 / 1" },
  ],
  "illustration": [
    { id: "ice-cream-walk", title: "Ice cream walk", kind: "image", src: "/premium/illustration/ice-cream-walk.jpg", ratio: "1 / 1" },
    { id: "low-poly-cloud", title: "Low-poly cloud", kind: "image", src: "/premium/illustration/low-poly-cloud.jpg", ratio: "1 / 1" },
    { id: "friends-on-steps", title: "Friends on the steps", kind: "image", src: "/premium/illustration/friends-on-steps.jpg", ratio: "1 / 1" },
    { id: "entomology-poster", title: "Entomology poster", kind: "image", src: "/premium/illustration/entomology-poster.jpg", ratio: "1 / 1" },
    { id: "lavender-run", title: "Running through lavender", kind: "image", src: "/premium/illustration/lavender-run.jpg", ratio: "1 / 1" },
    { id: "kayak-poster", title: "Kayaking travel poster", kind: "image", src: "/premium/illustration/kayak-poster.jpg", ratio: "1 / 1" },
    { id: "harvest-market", title: "Harvest market", kind: "image", src: "/premium/illustration/harvest-market.jpg", ratio: "1 / 1" },
    { id: "panther-sun", title: "Panther and red sun", kind: "image", src: "/premium/illustration/panther-sun.jpg", ratio: "1 / 1" },
    { id: "garden-collective", title: "Community garden", kind: "image", src: "/premium/illustration/garden-collective.jpg", ratio: "1 / 1" },
  ],
  "filmmaking": [
    { id: "astronaut-in-bloom", title: "Astronaut in the bloom walls", kind: "video", src: "/premium/filmmaking/astronaut-in-bloom.mp4", poster: "/premium/filmmaking/astronaut-in-bloom-poster.jpg", ratio: "16 / 9" },
  ],
  "influencer-marketing": [
    { id: "bag-reveal", title: "Couple's bag reveal", kind: "video", src: "/premium/influencer-marketing/bag-reveal.mp4", poster: "/premium/influencer-marketing/bag-reveal-poster.jpg", ratio: "9 / 16" },
    { id: "street-run-check", title: "Street style check-in", kind: "video", src: "/premium/influencer-marketing/street-run-check.mp4", poster: "/premium/influencer-marketing/street-run-check-poster.jpg", ratio: "9 / 16" },
    { id: "get-ready-routine", title: "Get-ready routine", kind: "video", src: "/premium/influencer-marketing/get-ready-routine.mp4", poster: "/premium/influencer-marketing/get-ready-routine-poster.jpg", ratio: "9 / 16" },
  ],
};

export const findCollection = (slug: string) => PREMIUM_COLLECTIONS.find((c) => c.slug === slug) ?? null;
export const itemsOf = (slug: string): PremiumItem[] => premiumItems[slug] ?? [];
export const findItem = (slug: string, id: string) => itemsOf(slug).find((i) => i.id === id) ?? null;
