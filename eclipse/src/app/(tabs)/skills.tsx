import { art } from "@/lib/art";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { Image } from "expo-image";
import { ArrowDownAZ, BadgeCheck, Clock, LayoutGrid, List, Play, Plus, Puzzle, Timer, Trash2, X } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import { Page } from "@/components/Shell";
import { Spinner } from "@/components/kit";
import { CnBtn, CnModal, ConnectHeader, ConnectNav, EmptyCard, Field, FindRow, H2, SquareBtn, UTabs } from "@/components/connect/kit";
import { handToCore } from "@/lib/handoff";
import { errText, useApi } from "@/lib/api";
import { SKILLS, skillStart, type Skill } from "@/lib/catalog";
import { API_URL } from "@/lib/config";
import { useTheme } from "@/theme";

// The Skills page, copied from the web (SkillsView.tsx + skills.css): Explore and My skills tabs, a search with a card/list switch and a sort, "Skills by Eclipse" with the big preview cards,
// and for your own skills a New skill button, the list with Run and a bin, and the New skill dialog. Running a skill opens a Core chat that starts with it.
const VIEW_KEY = "eclipse-skills-view";
type Own = { id: string; name: string; blurb: string; instructions: string };

export default function Skills() {
  const t = useTheme();
  const router = useRouter();
  const api = useApi();
  const [tab, setTab] = useState<"explore" | "mine">("explore");
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"cards" | "list">("cards");
  const [sort, setSort] = useState<"name" | "time">("name");
  const [own, setOwn] = useState<Own[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: "", blurb: "", instructions: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => { SecureStore.getItemAsync(VIEW_KEY).then((v) => { if (v === "list") setView("list"); }).catch(() => {}); }, []);
  useEffect(() => { api.get<{ items: Own[] }>("/api/user-skills").then((r) => setOwn(r.items ?? [])).catch((e) => { setOwn([]); setError(errText(e)); }); }, [api]);
  const flip = () => { const n = view === "cards" ? "list" : "cards"; setView(n); SecureStore.setItemAsync(VIEW_KEY, n).catch(() => {}); };

  async function create() {
    setSaving(true); setError("");
    try {
      const d = await api.post<Own>("/api/user-skills", form);
      setOwn((l) => [d, ...(l ?? [])]); setCreating(false); setForm({ name: "", blurb: "", instructions: "" }); setTab("mine");
    } catch (e) { setError(errText(e, "Could not save the skill.")); } finally { setSaving(false); }
  }
  async function remove(id: string) { setOwn((l) => l?.filter((s) => s.id !== id) ?? null); await api.del(`/api/user-skills/${id}`).catch(() => {}); }
  const run = (text: string) => { handToCore({ text, attach: [] }); router.push("/core"); };

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = SKILLS.filter((s) => !q || s.name.toLowerCase().includes(q) || s.blurb.toLowerCase().includes(q));
    return [...list].sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name) : a.minutes - b.minutes));
  }, [query, sort]);

  const ico = <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: t.card, borderWidth: 1, borderColor: t.line2, alignItems: "center", justifyContent: "center" }}><Puzzle size={18} color={t.fg} /></View>;
  const runBtn = (s: Skill) => <Pressable onPress={() => run(skillStart(s))} style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 9, paddingHorizontal: 20, borderRadius: 999, backgroundColor: t.accent }}><Play size={14} color={t.onAccent} fill={t.onAccent} /><Text style={{ color: t.onAccent, fontSize: 15, fontWeight: "500" }}>Run</Text></Pressable>;
  const tags = (s: Skill) => (
    <View style={{ flexDirection: "row", gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Clock size={15} color={t.muted} /><Text style={{ color: t.muted, fontSize: 13 }}>{s.minutes} min</Text></View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Puzzle size={15} color={t.muted} /><Text style={{ color: t.muted, fontSize: 13 }}>Skill</Text></View>
    </View>
  );

  return (
    <Page onRefresh={() => api.get<{ items: Own[] }>("/api/user-skills").then((r) => setOwn(r.items ?? []))} title="Skills">
      <ConnectHeader title="Skills" line="Ready-made recipes your agents can run for you." />
      <ConnectNav current="/skills" />
      <View style={{ marginTop: 6 }}>
        <UTabs tabs={[["explore", "Explore"], ["mine", "My skills"]]} value={tab} onChange={(v) => setTab(v as "explore" | "mine")} />
        {tab === "explore" ? (
          <FindRow value={query} onChange={setQuery} buttons={<>
            <SquareBtn label={view === "cards" ? "Show as list" : "Show as cards"} onPress={flip}>{view === "cards" ? <List size={18} color={t.fg} /> : <LayoutGrid size={18} color={t.fg} />}</SquareBtn>
            <SquareBtn label={sort === "name" ? "Sorted by name, switch to quickest first" : "Sorted by time, switch to name"} onPress={() => setSort((s) => (s === "name" ? "time" : "name"))}>{sort === "name" ? <ArrowDownAZ size={18} color={t.fg} /> : <Timer size={18} color={t.fg} />}</SquareBtn>
          </>} />
        ) : null}
      </View>

      {tab === "mine" ? (
        <View>
          <View style={{ flexDirection: "row", justifyContent: "flex-end", marginTop: 18 }}><CnBtn red label="New skill" icon={<Plus size={16} color={t.onAccent} />} onPress={() => { setCreating(true); setError(""); }} /></View>
          {error && !creating ? <Text style={{ color: t.danger, fontSize: 14, marginTop: 12 }}>{error}</Text> : null}
          {own === null ? <Spinner /> : own.length === 0 ? <EmptyCard icon={<Puzzle size={44} strokeWidth={1.4} color={t.muted2} />} title="No skills of your own yet" body="Write the steps you want the assistant to follow, then run them whenever you like." /> : (
            <View style={{ gap: 10, marginTop: 16 }}>
              {own.map((s) => (
                <View key={s.id} style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14, paddingHorizontal: 16, borderWidth: 1, borderColor: t.line, borderRadius: 22, backgroundColor: t.card }}>
                  {ico}
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text numberOfLines={1} style={{ color: t.fg, fontSize: 17, fontWeight: "500" }}>{s.name}</Text>
                    <Text numberOfLines={1} style={{ color: t.muted, fontSize: 14 }}>{s.blurb || s.instructions.slice(0, 90)}</Text>
                  </View>
                  <CnBtn label="Run" icon={<Play size={14} color={t.fg} />} onPress={() => run(`Use the skill "${s.name}" (id: ${s.id}). Ask me only what you need to begin.`)} />
                  <Pressable accessibilityLabel={`Delete ${s.name}`} onPress={() => void remove(s.id)} hitSlop={8}><Trash2 size={16} color={t.muted} /></Pressable>
                </View>
              ))}
            </View>
          )}
        </View>
      ) : (
        <View>
          <H2 icon={<BadgeCheck size={24} color={t.accent} />}>Skills by Eclipse</H2>
          <View style={{ gap: view === "list" ? 12 : 22 }}>
            {shown.map((s) => view === "list" ? (
              <View key={s.id} style={{ flexDirection: "row", alignItems: "center", gap: 16, padding: 10, borderWidth: 1, borderColor: t.line, borderRadius: 22, backgroundColor: t.card }}>
                <Image source={art(s.image)} style={{ width: 112, height: 84, borderRadius: 14 }} contentFit="cover" />
                <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>{ico}<View style={{ flex: 1, minWidth: 0 }}><Text numberOfLines={1} style={{ color: t.fg, fontSize: 17, fontWeight: "500" }}>{s.name}</Text><Text numberOfLines={2} style={{ color: t.muted, fontSize: 14 }}>{s.blurb}</Text></View></View>
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>{tags(s)}{runBtn(s)}</View>
                </View>
              </View>
            ) : (
              <View key={s.id} style={{ gap: 12 }}>
                <View style={{ width: "100%", aspectRatio: 16 / 10, borderRadius: 18, overflow: "hidden", borderWidth: 1, borderColor: t.line2, backgroundColor: t.input }}>
                  <Image source={art(s.image)} style={{ width: "100%", height: "100%" }} contentFit="cover" contentPosition={{ top: "30%", left: "50%" }} />
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 4 }}>
                  {ico}
                  <View style={{ flex: 1, minWidth: 0 }}><Text numberOfLines={2} style={{ color: t.fg, fontSize: 17, fontWeight: "500" }}>{s.name}</Text></View>
                  {tags(s)}
                  {runBtn(s)}
                </View>
              </View>
            ))}
          </View>
          {shown.length === 0 ? <Text style={{ color: t.muted, margin: 30 }}>No skills match “{query}”.</Text> : null}
        </View>
      )}

      <CnModal open={creating} onClose={() => setCreating(false)} title="New skill" line="Describe the job and the steps. The assistant follows them when you run the skill.">
        <Field label="Name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} placeholder="Weekly product drop" maxLength={60} />
        <Field label="Short description" value={form.blurb} onChange={(v) => setForm({ ...form, blurb: v })} placeholder="Three launch visuals for a new product" maxLength={160} />
        <Field label="Steps" multiline value={form.instructions} onChange={(v) => setForm({ ...form, instructions: v })} placeholder={"1. Ask for the product and its price.\n2. Write three prompts: hero, detail, lifestyle.\n3. Render each at 4:5."} maxLength={4000} />
        {error ? <Text style={{ color: t.danger, fontSize: 14, marginBottom: 8 }}>{error}</Text> : null}
        <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 8 }}>
          <CnBtn label="Cancel" icon={<X size={14} color={t.fg} />} onPress={() => setCreating(false)} />
          <CnBtn red label="Save skill" disabled={saving || !form.name.trim() || form.instructions.trim().length < 10} onPress={() => void create()} />
        </View>
      </CnModal>
    </Page>
  );
}
