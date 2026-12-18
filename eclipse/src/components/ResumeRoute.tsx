import { useGlobalSearchParams, usePathname, useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { useAuth } from "@clerk/expo";
import { readRoute, resumable, savable, saveRoute } from "@/lib/resume";

// Keeps the current screen in the phone's storage, and on a fresh start opens it again (once), so the app resumes where the person was.
export function ResumeRoute() {
  const { isLoaded, isSignedIn } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  const restored = useRef(false);

  // Save every screen change.
  useEffect(() => {
    if (!isLoaded || !isSignedIn || !savable(pathname)) return;
    const q = Object.entries(params).filter(([, v]) => typeof v === "string").map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v as string)}`).join("&");
    void saveRoute(q ? `${pathname}?${q}` : pathname);
  }, [pathname, params, isLoaded, isSignedIn]);

  // On a fresh start the app opens on the dashboard: go to the saved screen instead, once.
  useEffect(() => {
    if (restored.current || !isLoaded || !isSignedIn) return;
    restored.current = true;
    if (pathname !== "/") return;
    void readRoute().then((href) => { if (href && resumable(href)) router.replace(href as never); });
  }, [isLoaded, isSignedIn, pathname, router]);

  return null;
}
