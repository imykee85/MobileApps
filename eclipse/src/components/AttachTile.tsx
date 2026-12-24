import { Image } from "expo-image";
import { X } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { useAuthHeaders } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { useTheme } from "@/theme";

/**
 * One uploaded picture, video or file shown INSIDE a prompt box, the way Claude shows an attachment:
 * an 80 pt rounded square above the text, with a small close button in its top-right corner.
 * No number tags: the order is kept internally, never drawn on the thumbnail.
 */
export const ATTACH_SIZE = 80;

export function AttachTile({ uri, label, headers, onOpen, onRemove, children }: { uri?: string | null; label: string; headers?: Record<string, string>; onOpen?: () => void; onRemove: () => void; children?: ReactNode }) {
  const t = useTheme();
  const auth = useAuthHeaders();
  const own = !!uri && uri.startsWith(`${API_URL}/api/`); // a file behind the sign-in (a picture handed over by ShotMap or Previs) needs the header
  return (
    <View style={{ width: ATTACH_SIZE, height: ATTACH_SIZE }}>
      <Pressable accessibilityLabel={`Open ${label}`} onPress={onOpen} disabled={!onOpen} style={{ width: ATTACH_SIZE, height: ATTACH_SIZE, borderRadius: 14, overflow: "hidden", backgroundColor: t.input, borderWidth: 1, borderColor: t.line2 }}>
        {uri && (!own || headers || auth) ? <Image source={{ uri, headers: headers ?? (own ? auth : undefined) }} style={{ width: "100%", height: "100%" }} contentFit="cover" /> : null}
        {children}
      </Pressable>
      <Pressable accessibilityLabel={`Remove ${label}`} onPress={onRemove} hitSlop={8} style={{ position: "absolute", top: 6, right: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: "rgba(0,0,0,0.62)", alignItems: "center", justifyContent: "center" }}>
        <X size={12} color="#fff" />
      </Pressable>
    </View>
  );
}
