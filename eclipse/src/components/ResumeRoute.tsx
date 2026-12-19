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
  // While a fresh start is still reading the saved screen, nothing is saved: the dashboard it lands on first must not overwrite that saved screen.
  const holding = useRef(false);

  // On a fresh start the app opens on the dashboard: go to the saved screen instead, once. This runs before the save below.
  useEffect(() => {
    if (restored.current || !isLoaded || !isSignedIn) return;
    restored.current = true;
    if (pathname !== "/") return;
    holding.current = true;
    void readRoute().then((href) => {
      holding.current = false;
      if (href && resumable(href)) router.replace(href as never);
      else void saveRoute(pathname);
    });
  }, [isLoaded, isSignedIn, pathname, router]);

  // Save every screen change.
  useEffect(() => {
    if (!isLoaded || !isSignedIn || !savable(pathname) || holding.current) return;
    const q = Object.entries(params).filter(([, v]) => typeof v === "string").map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v as string)}`).join("&");
    void saveRoute(q ? `${pathname}?${q}` : pathname);
  }, [pathname, params, isLoaded, isSignedIn]);

  return null;
}
