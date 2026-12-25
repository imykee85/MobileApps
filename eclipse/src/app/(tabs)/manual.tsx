import { useLocalSearchParams } from "expo-router";
import { ManualBody } from "@/components/ManualSheet";
import { Page } from "@/components/Shell";

// The manual for one screen or tool: only that screen's controls.
export default function Manual() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <Page title="Manual" account><ManualBody id={id ?? ""} /></Page>;
}
