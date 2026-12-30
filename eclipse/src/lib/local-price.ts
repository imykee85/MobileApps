import { useEffect, useState } from "react";
import { API_URL } from "@/lib/config";

// The "about this much in your money" tag next to a dollar price, as on the website (src/lib/i18n/format.ts and PriceBadge). Nothing shows for people paying in dollars or while the rate is unknown.
export function approxPrice(usd: number, currency: string, rate: number, lang: string): string | null {
  if (currency === "USD" || !Number.isFinite(rate) || rate <= 0) return null;
  let v = usd * rate;
  if (v >= 1000) { const mag = Math.pow(10, Math.floor(Math.log10(v)) - 2); v = Math.round(v / mag) * mag; }
  else if (v >= 100) v = Math.round(v);
  else v = Math.round(v * 100) / 100;
  let text: string;
  try {
    text = new Intl.NumberFormat(lang, { style: "currency", currency, currencyDisplay: "code", maximumFractionDigits: v >= 100 ? 0 : 2, minimumFractionDigits: 0 }).format(v).replace(/ /g, " ");
  } catch {
    text = `${currency} ${Math.round(v).toLocaleString("en-US")}`;
  }
  return `≈ ${text}`;
}

type Locale = { currency: string; rate: number; lang: string };
let cached: Promise<Locale | null> | null = null;
// Asked once per app run: the currency and today's rate for this phone's country.
function loadLocale(): Promise<Locale | null> {
  if (!cached) {
    cached = fetch(`${API_URL}/api/locale`, { headers: { Accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { currency?: string; rate?: number; lang?: string } | null) => (j && j.currency ? { currency: j.currency, rate: Number(j.rate), lang: j.lang ?? "en" } : null))
      .catch(() => null);
  }
  return cached;
}

export function useLocalPrice(usd: number | null): string | null {
  const [loc, setLoc] = useState<Locale | null>(null);
  useEffect(() => { let live = true; void loadLocale().then((l) => { if (live) setLoc(l); }); return () => { live = false; }; }, []);
  if (usd == null || !loc) return null;
  return approxPrice(usd, loc.currency, loc.rate, loc.lang);
}
