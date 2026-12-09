// Speech to text, copied from the web's use-dictation.ts: the mic button on a prompt box. Words are added to the box as they are recognised, after whatever was already typed.
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from "expo-speech-recognition";
import { useCallback, useRef, useState } from "react";

export function useDictation(text: string, setText: (v: string) => void, onError: (msg: string) => void) {
  const [listening, setListening] = useState(false);
  const base = useRef("");
  useSpeechRecognitionEvent("start", () => setListening(true));
  useSpeechRecognitionEvent("end", () => setListening(false));
  useSpeechRecognitionEvent("result", (e) => {
    const said = (e.results[0]?.transcript ?? "").trim();
    setText(`${base.current}${base.current && said ? " " : ""}${said}`);
  });
  useSpeechRecognitionEvent("error", (e) => { if (e.error === "not-allowed" || e.error === "service-not-allowed") onError("Allow the microphone and speech recognition in Settings to talk instead of typing."); else if (e.error !== "aborted" && e.error !== "no-speech") onError("Voice input could not start."); });
  const toggle = useCallback(async () => {
    if (listening) { ExpoSpeechRecognitionModule.stop(); return; }
    const p = await ExpoSpeechRecognitionModule.requestPermissionsAsync().catch(() => null);
    if (!p?.granted) { onError("Allow the microphone and speech recognition in Settings to talk instead of typing."); return; }
    base.current = text.trim();
    ExpoSpeechRecognitionModule.start({ lang: "en-US", interimResults: true, continuous: true });
  }, [listening, text, onError]);
  const stop = useCallback(() => ExpoSpeechRecognitionModule.stop(), []);
  return { listening, toggle, stop };
}
