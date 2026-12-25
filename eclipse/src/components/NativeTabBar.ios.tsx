import { isLiquidGlassAvailable } from "expo-glass-effect";
import * as Haptics from "expo-haptics";
import { usePathname, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { View, type ImageSourcePropType } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Tabs } from "react-native-screens";
import { CreateMenu } from "@/components/CreateMenu";
import { menuGroups } from "@/components/Shell";
import { useKeyboard } from "@/components/ScaleView";
import { barHidden, litTab, NATIVE_BAR, NATIVE_LIFT, TABS, tabOf, useCreateSlot, type TabName } from "@/lib/tab-bar";
import { useTheme } from "@/theme";

// Apple's own tab bar (iOS 26 and later): the glass that lifts, stretches and magnifies while the choice moves is drawn by the phone, and a finger can drag it along the bar.
// It is only the bar. The screens stay in the app's own tabs, so hidden pages, the Create tab's changing name and everything else work as before.
// It sits outside ScaleView, in real points, so it has the same size as in Apple's apps.
export const nativeTabBar = isLiquidGlassAvailable();

const ICONS: Record<string, ImageSourcePropType> = {
  index: require("../../assets/tabs/home.png"), create: require("../../assets/tabs/create.png"), library: require("../../assets/tabs/library.png"), core: require("../../assets/tabs/core.png"),
  "/image": require("../../assets/tabs/image.png"), "/agents": require("../../assets/tabs/agents.png"), "/canvas": require("../../assets/tabs/canvas.png"), "/ingredients": require("../../assets/tabs/ingredients.png"),
  "/gallery": require("../../assets/tabs/gallery.png"), "/assets": require("../../assets/tabs/assets.png"), "/treatment": require("../../assets/tabs/treatment.png"), "/prompts": require("../../assets/tabs/prompts.png"),
  "/video": require("../../assets/tabs/video.png"), "/audio": require("../../assets/tabs/audio.png"), "/design": require("../../assets/tabs/design.png"),
};
const CLEAR = "rgba(0,0,0,0.004)"; // as good as nothing: a fully clear colour can be read as "not set", which would be white

export function NativeTabBar() {
  const t = useTheme();
  const path = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const kb = useKeyboard();
  const slot = useCreateSlot(path);
  const [menu, setMenu] = useState(false);
  const open = tabOf(path);
  const [last, setLast] = useState<TabName>(open ?? "index");
  if (open && open !== last) setLast(open);
  // The bar moves by itself on a tap. Until the tapped screen has opened, the app must not ask for the old tab back.
  const [tapped, setTapped] = useState<TabName | null>(null);
  if (tapped && tapped === open) setTapped(null);
  // Counts the times the bar moved to a tab that was not opened after all: a new number makes it go back.
  const [undo, setUndo] = useState(0);
  useEffect(() => {
    if (!tapped) return;
    const id = setTimeout(() => { setTapped(null); setUndo((n) => n + 1); }, 1200);
    return () => clearTimeout(id);
  }, [tapped]);

  const hold = useRef<{ timer: ReturnType<typeof setTimeout> | null; x: number; from: number; fired: boolean }>({ timer: null, x: 0, from: 0, fired: false });
  const letGo = () => { if (hold.current.timer) clearTimeout(hold.current.timer); hold.current.timer = null; };
  useEffect(() => letGo, []);

  const hidden = kb > 0 || !open || barHidden(path);
  const studio = slot && path !== "/create" ? menuGroups("").flatMap((g) => g.items).find((i) => i.href === slot) : undefined;

  // Only a person's own tap opens anything. The bar also reports the moves the app asked for; those are left alone, so the two can never call each other in turn.
  const chosen = (name: TabName, repeated: boolean) => {
    if (name === "create" && hold.current.fired) { hold.current.fired = false; if (!repeated) setUndo((n) => n + 1); return; }
    const tab = TABS.find((g) => g.name === name);
    if (!tab) return;
    if (!repeated) setTapped(name);
    router.navigate((name === "create" && slot ? slot : tab.href) as never);
  };

  return (
    <>
      <View
        pointerEvents={hidden ? "none" : "auto"}
        style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: NATIVE_BAR + NATIVE_LIFT + insets.bottom }}
        onLayout={(e) => { hold.current.x = e.nativeEvent.layout.width; }}
        onTouchStart={(e) => {
          const at = e.nativeEvent.pageX / (hold.current.x || 1);
          letGo(); hold.current.fired = false; hold.current.from = e.nativeEvent.pageX;
          if (at < 0.25 || at >= 0.5) return;
          hold.current.timer = setTimeout(() => { hold.current.fired = true; void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); setMenu(true); }, 450);
        }}
        onTouchMove={(e) => { if (Math.abs(e.nativeEvent.pageX - hold.current.from) > 8) letGo(); }} // dragging the glass along the bar is not a hold
        onTouchEnd={letGo}
        onTouchCancel={letGo}
      >
        <Tabs.Host
          navStateRequest={{ selectedScreenKey: litTab(tapped, open, last), baseProvenance: undo }}
          onTabSelected={(e) => { const s = e.nativeEvent; if (s.actionOrigin === "user") chosen(s.selectedScreenKey as TabName, s.isRepeated); }}
          tabBarHidden={hidden}
          colorScheme={t.mode}
          nativeContainerStyle={{ backgroundColor: CLEAR }}
          ios={{ tabBarTintColor: t.fg, tabBarMinimizeBehavior: "never" }}
        >
          {TABS.map((g) => {
            const own = g.name === "create" && studio;
            return (
              <Tabs.Screen key={g.name} screenKey={g.name} title={own ? studio.label : g.label} style={{ backgroundColor: CLEAR }}
                specialEffects={{ repeatedTabSelection: { popToRoot: false, scrollToTop: false } }}
                ios={{ icon: { type: "imageSource", imageSource: ICONS[own ? String(studio.href) : g.name], renderingMode: "template" }, overrideScrollViewContentInsetAdjustmentBehavior: false }}>
                <View pointerEvents="none" />
              </Tabs.Screen>
            );
          })}
        </Tabs.Host>
      </View>
      <CreateMenu open={menu} onClose={() => { setMenu(false); hold.current.fired = false; }} />
    </>
  );
}
