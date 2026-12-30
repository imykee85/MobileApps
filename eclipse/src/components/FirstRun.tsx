import { Bot, Clapperboard, FolderOpen, Gift, Layers, X } from "lucide-react-native";
import * as SecureStore from "expo-secure-store";
import { useEffect, useState, type ReactNode } from "react";
import { Modal, Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import { Confetti } from "@/components/Confetti";
import { ImageStudioIcon } from "@/components/NavIcons";
import { ScaleView } from "@/components/ScaleView";
import { useCredits } from "@/lib/hooks";
import { useTheme } from "@/theme";

// What a new account sees on the dashboard (the web's WelcomeOffer and FirstTour): the free-images welcome with confetti, then a short five-step tour. Each shows once.
const SEEN = "eclipse-welcome-offer", TOUR = "eclipse-first-tour";
const get = (k: string) => SecureStore.getItemAsync(k).catch(() => null);
const set = (k: string) => SecureStore.setItemAsync(k, "1").catch(() => {});

function Dialog({ icon, title, text, onClose, children }: { icon: ReactNode; title: string; text: string; onClose: () => void; children: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: "rgba(0,0,0,.66)", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <View style={{ width: "100%", maxWidth: 440, padding: 32, borderRadius: 28, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, alignItems: "center" }}>
        <Pressable accessibilityLabel="Close" onPress={onClose} hitSlop={8} style={{ position: "absolute", top: 18, right: 18, width: 30, height: 30, borderRadius: 999, alignItems: "center", justifyContent: "center" }}><X size={16} color={t.muted} /></Pressable>
        <View style={{ width: 56, height: 56, marginBottom: 14, borderRadius: 28, backgroundColor: t.accent, alignItems: "center", justifyContent: "center" }}>{icon}</View>
        <Text style={{ color: t.fg, fontSize: 26, fontWeight: "700", letterSpacing: -0.5, textAlign: "center" }}>{title}</Text>
        <Text style={{ color: t.muted, fontSize: 14, lineHeight: 21, textAlign: "center", marginTop: 8, marginBottom: 26 }}>{text}</Text>
        {children}
      </View>
    </View>
  );
}

const STEPS = [
  { icon: (c: string) => <ImageStudioIcon size={26} color={c} />, title: "Create", text: "Open Image Studio, Video Studio or Audio Studio, describe what you want and press Generate. Everything you make is saved to your project." },
  { icon: (c: string) => <Clapperboard size={26} color={c} />, title: "Plan", text: "Treatment turns a rough idea into a plan. Prompts writes the exact prompt for the model you pick." },
  { icon: (c: string) => <Bot size={26} color={c} />, title: "Atlas", text: "Switch Atlas on in any prompt box. He improves your prompt, sets the box for you and only generates when you press the button." },
  { icon: (c: string) => <Layers size={26} color={c} />, title: "Core", text: "Core is your creative computer: chat, skills, tools, memory and connected apps, all in one place." },
  { icon: (c: string) => <FolderOpen size={26} color={c} />, title: "Keep", text: "Library, Gallery and Assets hold everything you make and upload. Deleted items wait in the Bin until you empty it." },
];

export function FirstRun({ onStart }: { onStart: () => void }) {
  const t = useTheme();
  const { credits } = useCredits();
  const left = credits?.freeImages ?? 0;
  const [welcome, setWelcome] = useState(false);
  const [tour, setTour] = useState(false);
  const [rain, setRain] = useState<"off" | "on" | "fading">("off");
  const [i, setI] = useState(0);
  const [asked, setAsked] = useState(false);

  useEffect(() => {
    if (!credits || asked) return;
    setAsked(true);
    (async () => {
      const [seen, done] = await Promise.all([get(SEEN), get(TOUR)]);
      if (left > 0 && !seen) { setWelcome(true); setRain("on"); return; }
      if (!done) setTour(true);
    })();
  }, [credits]); // eslint-disable-line react-hooks/exhaustive-deps

  async function closeWelcome(start = false) {
    setWelcome(false); setRain("fading"); await set(SEEN);
    if (start) onStart(); else if (!(await get(TOUR))) setTour(true);
  }
  async function closeTour() { setTour(false); await set(TOUR); }

  const visible = welcome || tour || rain !== "off";
  if (!visible) return null;
  const step = STEPS[i];
  const last = i === STEPS.length - 1;
  const button = (label: string, press: () => void) => <Pressable onPress={press} style={{ height: 50, alignSelf: "stretch", marginTop: 8, borderRadius: 999, backgroundColor: t.accent, alignItems: "center", justifyContent: "center" }}><Text style={{ color: t.onAccent, fontSize: 15, fontWeight: "500" }}>{label}</Text></Pressable>;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => (welcome ? closeWelcome() : closeTour())}>
      <ScaleView insets={false}>
        {welcome ? (
          <Dialog icon={<Gift size={26} color={t.onAccent} />} title="Welcome to Eclipse" text={`You have ${left} free image generation${left === 1 ? "" : "s"} on any model. Make something worth keeping.`} onClose={() => closeWelcome()}>
            {button("Start creating", () => closeWelcome(true))}
          </Dialog>
        ) : tour ? (
          <Dialog icon={step.icon(t.onAccent)} title={step.title} text={step.text} onClose={closeTour}>
            <View style={{ flexDirection: "row", gap: 6, marginBottom: 16, marginTop: -8 }}>{STEPS.map((_, n) => <View key={n} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: n === i ? t.accent : t.line2 }} />)}</View>
            {button(last ? "Done" : "Next", () => (last ? closeTour() : setI(i + 1)))}
            {!last ? <Pressable onPress={closeTour} style={{ marginTop: 10 }}><Text style={{ color: t.muted, fontSize: 14 }}>Skip</Text></Pressable> : null}
          </Dialog>
        ) : null}
        {rain !== "off" ? <Confetti fadeOut={rain === "fading"} onDone={() => setRain("off")} /> : null}
      </ScaleView>
    </Modal>
  );
}
