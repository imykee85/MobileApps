import { Page } from "@/components/Shell";
import { PaywallPanel } from "@/components/PaywallPanel";

// The paywall screen: opened from Settings > Billing "Upgrade your plan" on iPhone.
export default function Paywall() {
  return <Page title="Upgrade your plan" back><PaywallPanel /></Page>;
}
