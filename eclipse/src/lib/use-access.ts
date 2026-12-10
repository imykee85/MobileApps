import { useEffect, useState } from "react";
import { useApi } from "@/lib/api";

// The plan of the current workspace (website use-access.ts): fetched once and shared, so locks show at once. The server still checks every use itself.
export type PlanId = "free" | "starter" | "growth" | "scale";
export const PLAN_RANK: Record<PlanId, number> = { free: 0, starter: 1, growth: 2, scale: 3 };
export const PLAN_NAME: Record<PlanId, string> = { free: "Free", starter: "Starter", growth: "Growth", scale: "Scale" };
let cache: PlanId | null = null;

export function useAccess() {
  const api = useApi();
  const [plan, setPlan] = useState<PlanId | null>(cache);
  useEffect(() => { if (cache) return; api.get<{ plan?: PlanId }>("/api/access").then((d) => { if (d.plan) { cache = d.plan; setPlan(d.plan); } }).catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // True when the plan is known and ranks below the one needed.
  const below = (need: PlanId) => !!plan && PLAN_RANK[plan] < PLAN_RANK[need];
  return { plan, below };
}
