// Where the Eclipse server lives. Set EXPO_PUBLIC_API_URL in .env to point at a preview deployment; the default is the live site.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || "https://eclipse.cosmoslabsai.com").replace(/\/$/, "");
export const CLERK_KEY = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY || "";
// RevenueCat public SDK key for the Eclipse app (it is meant to ship inside the app).
export const REVENUECAT_IOS_KEY = process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY || "appl_GowbsRANvnbKufjKQqGTulMBNzl";
