import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";
import { LogoMark } from "@/components/LogoMark";
import { errText, useApi } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { questions, type QuestionId } from "@/lib/onboarding";
import { useTheme } from "@/theme";

// The onboarding questions and the welcome video, copied from the website's /onboarding.
export const ONBOARDING_DONE = "eclipse-onboarding-done";
export const ONBOARDING_PENDING = "eclipse-onboarding-pending";

function Welcome({ onLeave }: { onLeave: () => void }) {
  const t = useTheme();
  const player = useVideoPlayer(`${API_URL}/onboarding/welcome.mp4`, (p) => { p.muted = true; p.loop = false; p.play(); });
  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(0)).current;
  const left = useRef(false);
  const leave = () => { if (left.current) return; left.current = true; onLeave(); };
  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 900, delay: 350, useNativeDriver: true }).start();
    Animated.timing(rise, { toValue: 1, duration: 1000, delay: 600, useNativeDriver: true }).start();
    const sub = player.addListener("playToEnd", leave);
    const failed = player.addListener("statusChange", ({ status }) => { if (status === "error") setTimeout(leave, 6000); });
    const safety = setTimeout(leave, 20000); // nobody is stuck on this screen
    return () => { sub.remove(); failed.remove(); clearTimeout(safety); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Animated.View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "#000", opacity: fade, alignItems: "center", justifyContent: "center" }}>
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} allowsPictureInPicture={false} />
      <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,.42)" }} pointerEvents="none" />
      <Animated.View style={{ alignItems: "center", gap: 14, opacity: rise, transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>
        <LogoMark size={96} />
        <Text style={{ color: "#fff", fontSize: 36, fontWeight: "700", letterSpacing: -0.7, marginTop: 12, textShadowColor: "rgba(0,0,0,.6)", textShadowRadius: 24 }}>Welcome to Eclipse</Text>
        <Text style={{ color: "#d6d1ca", fontSize: 16 }}>Setting up your studio…</Text>
      </Animated.View>
      <Pressable onPress={leave} style={{ position: "absolute", right: 24, bottom: 28, paddingVertical: 10, paddingHorizontal: 20, borderRadius: 999, borderWidth: 1, borderColor: "rgba(255,255,255,.3)", backgroundColor: "rgba(0,0,0,.35)" }}><Text style={{ color: "#fff", fontSize: 14, fontWeight: "500" }}>Skip</Text></Pressable>
    </Animated.View>
  );
}

export default function Onboarding() {
  const t = useTheme();
  const api = useApi();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Partial<Record<QuestionId, string | string[]>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [video, setVideo] = useState(false);
  const leave = useRef(new Animated.Value(1)).current;

  const q = questions[step];
  const selected = answers[q.id];
  const picked = Array.isArray(selected) ? selected : selected ? [selected] : [];
  const last = step === questions.length - 1;
  const dark = t.mode === "dark";

  async function finish() {
    await SecureStore.setItemAsync(ONBOARDING_DONE, "1").catch(() => {});
    await SecureStore.deleteItemAsync(ONBOARDING_PENDING).catch(() => {});
    router.replace("/");
  }
  async function next() {
    if (!picked.length) return;
    if (!last) return setStep(step + 1);
    setBusy(true); setError("");
    try {
      await api.post("/api/onboarding", answers);
      Animated.timing(leave, { toValue: 0, duration: 600, useNativeDriver: true }).start();
      setVideo(true);
    } catch (e) { setError(errText(e, "Could not save your answers. Please try again.")); }
    setBusy(false);
  }

  return (
    <View style={{ flex: 1, backgroundColor: dark ? "#000" : "#faf8f5" }}>
      <Animated.View style={{ flex: 1, opacity: leave }} pointerEvents={video ? "none" : "auto"}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", alignItems: "center", gap: 24, padding: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <LogoMark size={52} />
          <View style={{ width: "100%", maxWidth: 520, padding: 28, borderRadius: 22, borderWidth: 1, borderColor: dark ? "rgba(255,255,255,.1)" : "rgba(0,0,0,.1)", backgroundColor: dark ? "#1a1a1a" : "#fff" }}>
            <Text style={{ color: t.muted, fontSize: 14, marginBottom: 12 }}>{`Step ${step + 1} of ${questions.length}`}</Text>
            <View style={{ height: 6, borderRadius: 999, backgroundColor: dark ? "rgba(255,255,255,.08)" : "rgba(0,0,0,.08)", overflow: "hidden" }}><View style={{ height: "100%", width: `${((step + 1) / questions.length) * 100}%`, backgroundColor: "#c00707", borderRadius: 999 }} /></View>
            <Text style={{ color: t.fg, fontSize: 24, fontWeight: "700", letterSpacing: -0.5, lineHeight: 29, marginTop: 36, marginBottom: q.multi ? 8 : 28 }}>{q.title}</Text>
            {q.multi ? <Text style={{ color: t.muted, fontSize: 14, marginBottom: 22 }}>Select all that apply.</Text> : null}
            <View style={{ gap: 12 }}>
              {q.options.map((opt) => {
                const on = picked.includes(opt);
                return (
                  <Pressable key={opt} onPress={() => setAnswers({ ...answers, [q.id]: q.multi ? (on ? picked.filter((o) => o !== opt) : [...picked, opt]) : opt })} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingVertical: 18, paddingHorizontal: 22, borderRadius: 999, borderWidth: 1, borderColor: on ? "#c00707" : dark ? "rgba(255,255,255,.18)" : "rgba(0,0,0,.18)", backgroundColor: on ? (dark ? "#1d0e0e" : "#fdecec") : dark ? "#111" : "#f1ede7" }}>
                    <Text style={{ color: t.fg, fontSize: 16, flexShrink: 1 }}>{opt}</Text>
                    <View style={{ width: 26, height: 26, borderRadius: q.multi ? 8 : 13, borderWidth: 1.5, borderColor: on ? "#c00707" : dark ? "rgba(255,255,255,.4)" : "rgba(0,0,0,.4)", backgroundColor: on ? "#c00707" : "transparent", alignItems: "center", justifyContent: "center" }}>
                      {on ? (q.multi ? <Text style={{ color: "#fff", fontSize: 15, fontWeight: "700", lineHeight: 18 }}>{"✓"}</Text> : <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: dark ? "#1d0e0e" : "#fdecec" }} />) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
            {error ? <Text style={{ color: dark ? "#ff6b6b" : "#c62828", fontSize: 14, marginTop: 18 }}>{error}</Text> : null}
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 32 }}>
              {step > 0 ? <Pressable disabled={busy} onPress={() => setStep(step - 1)} style={{ paddingVertical: 15, paddingHorizontal: 28, borderRadius: 999, borderWidth: 1, borderColor: dark ? "rgba(255,255,255,.25)" : "rgba(0,0,0,.25)", opacity: busy ? 0.5 : 1 }}><Text style={{ color: t.fg, fontSize: 16, fontWeight: "500" }}>Back</Text></Pressable> : <View />}
              <Pressable disabled={!picked.length || busy} onPress={next} style={{ paddingVertical: 15, paddingHorizontal: 28, borderRadius: 999, backgroundColor: !picked.length || busy ? (dark ? "#3a3a3a" : "#dcd7cf") : "#c00707" }}><Text style={{ color: !picked.length || busy ? (dark ? "#8a857e" : "#7a756e") : "#fff", fontSize: 16, fontWeight: "500" }}>{busy ? "Saving…" : last ? "Finish" : "Continue"}</Text></Pressable>
            </View>
          </View>
        </ScrollView>
      </Animated.View>
      {video ? <Welcome onLeave={finish} /> : null}
    </View>
  );
}
