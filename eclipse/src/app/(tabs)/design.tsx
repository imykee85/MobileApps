import { Box, Clapperboard, ChevronDown, FolderOpen, Layers, Mic, MonitorPlay, Music, Palette, Plus, SlidersHorizontal, LayoutTemplate, Workflow } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { AtlasPanel } from "@/components/AtlasPanel";
import { useAtlasHost } from "@/lib/atlas/store";
import { toolLines } from "@/lib/atlas/tools";
import { Page } from "@/components/Shell";
import { useTheme } from "@/theme";

// Design Studio, copied from the web page at its phone layout (design.css + the 3D and Motion docks). Two tabs, an empty stage, and the prompt box at the bottom.
type Tab = "3d" | "motion";

export default function DesignStudio() {
  const t = useTheme();
  const [tab, setTab] = useState<Tab>("3d");
  const [colour, setColour] = useState(true);
  const [prompt, setPrompt] = useState("");
  const [atlasOpen, setAtlasOpen] = useState(false);
  const [agentOn, setAgentOn] = useState(false);
  useAtlasHost({
    page: "design",
    context: () => ({ prompt, ingredients: 0, settings: [`Tab: ${tab === "3d" ? "3D" : "Motion"}`, tab === "3d" ? `Colour and texture: ${colour ? "on" : "off"}` : "", `Agent: Atlas (${agentOn ? "on" : "off"})`].filter(Boolean), screen: [`The ${tab === "3d" ? "3D" : "Motion"} tab is open.`, "The preview is empty."], tools: toolLines([{ id: "set_tab", label: "Switch tab", params: "tab: 3d or motion", does: "Switches Design Studio between the 3D and Motion tabs.", ready: true }, { id: "set_3d_options", label: "Colour and texture", params: "on: true or false", does: "Turns Colour and texture on or off for the next 3D model.", ready: tab === "3d", reason: "open the 3D tab first" }]), pictures: [] }),
    dom: () => [
      { name: "3D", kind: "press", state: tab === "3d", run: () => setTab("3d") },
      { name: "Motion", kind: "press", state: tab === "motion", run: () => setTab("motion") },
      ...(tab === "3d" ? [{ name: "Colour and texture", kind: "press" as const, state: colour, run: () => setColour((c) => !c) }] : []),
      { name: "Prompt", kind: "field", value: prompt, run: (v) => setPrompt(v ?? "") },
    ],
    setPrompt,
    generate: async () => "Making 3D models and motion graphics from the app is coming. Open Design Studio on the website to make it.",
    runTool: (id, p) => { if (id === "set_tab") { const w = String(p.tab ?? "").toLowerCase(); if (w === "3d" || w === "motion") { setTab(w); return ""; } return "Choose 3d or motion."; } if (id === "set_3d_options") { setColour(p.on !== false); return ""; } return "That tool isn't on this screen."; },
  });

  const chip = (label: string, opts: { icon?: ReactNode; chevron?: boolean; faded?: boolean; active?: boolean; grow?: boolean; onPress?: () => void } = {}) => (
    <Pressable key={label} onPress={opts.onPress} style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, height: 36, paddingHorizontal: 9, borderRadius: 18, borderWidth: 1, borderColor: opts.active ? t.accent : t.line2, backgroundColor: opts.active ? `${t.accent}26` : t.card, opacity: opts.faded ? 0.55 : 1, ...(opts.grow ? { flexGrow: 1, flexShrink: 0 } : null) }}>
      {opts.icon ? <View style={{ flexShrink: 0 }}>{opts.icon}</View> : null}
      <Text numberOfLines={1} style={{ color: t.fg, fontSize: 14, fontWeight: "500", flexShrink: 1 }}>{label}</Text>
      {opts.chevron ? <ChevronDown size={12} color={t.fg} /> : null}
    </Pressable>
  );
  const round = (icon: ReactNode, key: string) => <Pressable key={key} style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, alignItems: "center", justifyContent: "center" }}>{icon}</Pressable>;
  const sw = <Pressable onPress={() => { const on = !agentOn; setAgentOn(on); if (on) setAtlasOpen(true); }} style={{ width: 34, height: 20, borderRadius: 10, backgroundColor: agentOn ? t.accent : t.line2, padding: 2, alignItems: agentOn ? "flex-end" : "flex-start" }}><View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: "#fff" }} /></Pressable>;
  const atlas = (key: string) => [chip("Atlas", { icon: <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.fg }} />, grow: true, onPress: () => { setAgentOn(true); setAtlasOpen(true); } }), <View key={`${key}-sw`}>{sw}</View>];

  const footer = (
    <View style={{ paddingHorizontal: 9, paddingTop: 8, paddingBottom: 21, backgroundColor: t.bg }}>
      <View style={{ borderWidth: 1, borderColor: t.line2, borderRadius: 28, backgroundColor: t.input, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 10, gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8, marginBottom: 5 }}>
          <Pressable style={{ width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: t.line2, backgroundColor: t.card, alignItems: "center", justifyContent: "center", marginTop: 2 }}><Plus size={16} color={t.fg} /></Pressable>
          <TextInput value={prompt} onChangeText={setPrompt} multiline placeholder={tab === "3d" ? "Describe the model you imagine, or add a picture..." : "A 10-second logo reveal for a coffee brand, warm tones, steam rising..."} placeholderTextColor={t.placeholder} style={{ flex: 1, color: t.fg, fontSize: 16, lineHeight: 24, minHeight: tab === "3d" ? 48 : 72, paddingTop: 4 }} />
        </View>
        {tab === "3d" ? (
          <>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              {round(<FolderOpen size={14} color={t.fg} />, "folder")}
              {chip("Rig for animation", { faded: true })}
              {chip("Colour and texture", { active: colour, onPress: () => setColour((c) => !c) })}
              <View style={{ flex: 1 }}>{chip("Model", { chevron: true, grow: true })}</View>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              {chip("Detail", { faded: true, grow: true })}
              {chip("ShotMap", { faded: true, grow: true })}
              {chip("Ingredients", { icon: <Layers size={14} color={t.fg} />, grow: true })}
              {chip("Open canvas", { icon: <Workflow size={14} color={t.fg} />, grow: true })}
              {atlas("3d")}
            </View>
          </>
        ) : (
          <>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              {round(<Mic size={14} color={t.fg} />, "mic")}
              {round(<SlidersHorizontal size={14} color={t.fg} />, "sliders")}
              {chip("16:9", { chevron: true })}
              {chip("Auto length", { chevron: true, grow: true })}
              {chip("Loop")}
              {chip("Audio", { icon: <Music size={14} color={t.fg} /> })}
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              {chip("Brand kit", { icon: <Palette size={14} color={t.fg} />, grow: true })}
              {chip("Ingredients", { icon: <Layers size={14} color={t.fg} />, grow: true })}
              {chip("Templates", { icon: <LayoutTemplate size={14} color={t.fg} />, grow: true })}
              {atlas("motion")}
            </View>
          </>
        )}
        <View style={{ height: 42, borderRadius: 21, backgroundColor: t.line2, alignItems: "center", justifyContent: "center", marginTop: 8 }}>
          <Text style={{ color: t.muted, fontSize: 16, fontWeight: "600" }}>{tab === "3d" ? "Make 3D model" : "Generate"}</Text>
        </View>
      </View>
    </View>
  );

  return (
    <Page title="Design Studio" footer={footer}>
      <AtlasPanel open={atlasOpen} onClose={() => setAtlasOpen(false)} />
      <View style={{ alignItems: "center", gap: 16, marginTop: -4 }}>
        <Text style={{ color: t.muted, fontSize: 15 }}>3D models and motion graphics</Text>
        <View style={{ flexDirection: "row", padding: 3, borderRadius: 999, borderWidth: 1, borderColor: t.line2, backgroundColor: t.input }}>
          {([["3d", "3D", Box], ["motion", "Motion", Clapperboard]] as const).map(([k, label, Icon]) => (
            <Pressable key={k} onPress={() => setTab(k)} style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 9, paddingHorizontal: 26, borderRadius: 999, backgroundColor: tab === k ? t.accent : "transparent" }}>
              <Icon size={16} color={tab === k ? t.onAccent : t.fg} />
              <Text style={{ color: tab === k ? t.onAccent : t.fg, fontSize: 14, fontWeight: "500" }}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <View style={{ width: "100%", aspectRatio: 16 / 9, borderRadius: 20, borderWidth: 1, borderStyle: tab === "3d" ? "dashed" : "solid", borderColor: t.line2, backgroundColor: t.card, alignItems: "center", justifyContent: "center", gap: 10, marginTop: 18, shadowColor: "#000", shadowOpacity: t.mode === "dark" ? 0.5 : 0.12, shadowRadius: 30, shadowOffset: { width: 0, height: 18 } }}>
          {tab === "3d" ? <Box size={30} color={t.muted} strokeWidth={1.4} /> : <MonitorPlay size={30} color={t.muted} strokeWidth={1.4} />}
          <Text style={{ color: t.muted, fontSize: 13 }}>{tab === "3d" ? "Your model appears here" : "Your motion appears here"}</Text>
        </View>
      </View>
    </Page>
  );
}
