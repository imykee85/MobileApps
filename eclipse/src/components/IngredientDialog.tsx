import { CloseButton } from "@/components/CloseButton";
import { pickFromDevice } from "@/lib/device-pick";
import { Image } from "expo-image";
import { Modal, Pressable, View } from "react-native";
import { useEffect, useState } from "react";
import { Text, TextInput } from "@/components/AppText";
import { ScaleView } from "@/components/ScaleView";
import { askRights } from "@/components/RightsGate";

import { errText } from "@/lib/api";
import { useSendPicture, type UploadedPicture } from "@/lib/pick-upload";
import { useSession } from "@/lib/session";
import { useTheme } from "@/theme";
import { PlusMenu } from "@/components/PlusMenu";
import type { Source } from "@/lib/device-pick";

export type Kind = "character" | "product" | "scene" | "asset";
const LABEL: Record<Kind, string> = { character: "Character", product: "Product", scene: "Scene", asset: "Asset" };
const PLACEHOLDER: Record<Kind, string> = { product: "e.g. Blue bottle", character: "e.g. Maya", scene: "e.g. Rooftop at dusk", asset: "e.g. Summer lookbook" };

// The web's "Add an ingredient" dialog: Character / Product / Scene chips, a picture box, a Name field and Upload.
// Upload asks the media upload agreement first (askRights), like every other upload.
export function IngredientDialog({ open, initial, kinds = ["character", "product", "scene"], onClose, onDone }: { open: boolean; initial: Kind; kinds?: Kind[]; onClose: () => void; onDone: (picture: UploadedPicture | null) => void }) {
  const t = useTheme();
  const send = useSendPicture();
  const { current } = useSession();
  const [kind, setKind] = useState<Kind>(initial);
  const [pic, setPic] = useState<{ uri: string; name: string; width?: number; height?: number } | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  // iPhone cannot show a second pop-up (the photo picker, the agreement) on top of this one: the dialog steps aside while it is up and comes back after.
  const [away, setAway] = useState(false);
  const aside = async <T,>(f: () => Promise<T>): Promise<T> => { setAway(true); await new Promise((r) => setTimeout(r, 450)); try { return await f(); } finally { setAway(false); } };
  useEffect(() => { if (open) { setKind(initial); setPic(null); setName(""); setErr(""); setBusy(false); } }, [open, initial]);

  async function choose(src?: Source) {
    setErr("");
    // The same iPhone menu as every "+" (Photo Library, Take Photo or Video, Choose Files).
    const r = await aside(async () => {
      try { return await pickFromDevice(src); } catch (e) { return errText(e); }
    });
    if (typeof r === "string") { setErr(r); return; }
    if (!r) return;
    if (r.kind !== "picture") { setErr("Add a picture here."); return; }
    setPic({ uri: r.uri, name: r.name, width: r.width, height: r.height });
    if (!name.trim()) setName(r.name.replace(/\.[^.]+$/, "").slice(0, 80));
  }
  async function submit() {
    if (!pic || busy) return;
    if (!(await aside(() => askRights()))) return;
    setBusy(true); setErr("");
    try {
      const u = await send(pic.uri, name.trim() || "Ingredient", kind, current?.id ?? null, pic.width, pic.height);
      onDone(u); onClose();
    } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  }
  const ready = !!pic && !busy;
  return (
    <Modal visible={open && !away} transparent animationType="fade" onRequestClose={() => { if (!busy) onClose(); }}>
      <ScaleView>
        <Pressable style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: "rgba(0,0,0,0.66)" }} onPress={() => !busy && onClose()} />
        <View pointerEvents="box-none" style={{ flex: 1, justifyContent: "center", padding: 16 }}>
          <View style={{ gap: 14, padding: 24, borderWidth: 1, borderColor: t.line2, borderRadius: 28, backgroundColor: t.bg }}>
            <CloseButton onPress={onClose} disabled={busy} style={{ position: "absolute", top: 12, right: 12, zIndex: 2 }} />
            <Text style={{ color: t.fg, fontSize: 22, fontWeight: "700", paddingRight: 44 }}>{kinds.length > 1 ? "Add an ingredient" : "Add a picture"}</Text>
            {kinds.length > 1 ? <View style={{ flexDirection: "row", gap: 8 }}>
              {kinds.map((k) => (
                <Pressable key={k} accessibilityRole="button" onPress={() => setKind(k)} style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: kind === k ? t.accent : t.line2, backgroundColor: kind === k ? t.accent : "transparent", alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ color: kind === k ? t.onAccent : t.fg, fontSize: 15, fontWeight: "500" }}>{LABEL[k]}</Text>
                </Pressable>
              ))}
            </View> : null}
            <PlusMenu onSelect={(src) => void choose(src)}><Pressable disabled={busy} style={{ height: 200, borderWidth: 1, borderStyle: "dashed", borderColor: t.line2, borderRadius: 20, backgroundColor: t.card, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
              {pic ? <Image source={{ uri: pic.uri }} style={{ width: "100%", height: "100%" }} contentFit="cover" /> : (
                <View style={{ alignItems: "center", gap: 6, padding: 16 }}>
                  <Text style={{ color: t.fg, fontSize: 17 }}>Choose a picture</Text>
                  <Text style={{ color: t.muted, fontSize: 13, textAlign: "center" }}>PNG, JPEG or WebP. Large photos are made smaller automatically.</Text>
                </View>
              )}
            </Pressable></PlusMenu>
            <View style={{ gap: 6 }}>
              <Text style={{ color: t.muted, fontSize: 15 }}>Name</Text>
              <TextInput value={name} onChangeText={setName} maxLength={80} placeholder={PLACEHOLDER[kind]} placeholderTextColor={t.placeholder} style={{ height: 46, paddingHorizontal: 16, borderWidth: 1, borderColor: t.line2, borderRadius: 14, backgroundColor: t.input, color: t.fg, fontSize: 17 }} />
            </View>
            {err ? <Text style={{ color: t.danger, fontSize: 15 }}>{err}</Text> : null}
            <Pressable onPress={submit} disabled={!ready} style={{ minHeight: 46, borderRadius: 999, backgroundColor: t.accent, alignItems: "center", justifyContent: "center", opacity: ready ? 1 : 0.45 }}>
              <Text style={{ color: t.onAccent, fontSize: 17, fontWeight: "600" }}>{busy ? "Uploading…" : "Upload"}</Text>
            </Pressable>
          </View>
        </View>
      </ScaleView>
    </Modal>
  );
}
