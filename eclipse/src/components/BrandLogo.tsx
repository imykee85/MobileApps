import { Cloud, FileText, Film, Mail, type LucideIcon } from "lucide-react-native";
import {
  siClaude, siDiscord, siDropbox, siGithub, siGmail, siGooglecalendar, siGoogledocs, siGoogledrive, siGooglesheets, siHubspot, siInstagram, siJira, siLinear, siNotion, siOpenai,
  siSalesforce, siSendgrid, siSlack, siSupabase, siTelegram, siTiktok, siTodoist, siTwilio, siVimeo, siWhatsapp, siYoutube, type SimpleIcon,
  siX, siGooglegemini, siPerplexity, siMeta,
} from "simple-icons";
import { View } from "react-native";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";

// The brand tiles of the web's Core (src/components/connect/brands.tsx): the real mark on the brand colour, from the open Simple Icons set. Outlook, OneDrive and Frame.io use a plain stand-in glyph.
const white = "#ffffff";
type Brand = { icon: SimpleIcon | LucideIcon; bg: string | [string, string] | [string, string, string]; fg: string };
const BRANDS: Record<string, Brand> = {
  telegram: { icon: siTelegram, bg: ["#37aee2", "#1e96c8"], fg: white },
  whatsapp: { icon: siWhatsapp, bg: "#25d366", fg: white },
  slack: { icon: siSlack, bg: white, fg: "#4a154b" },
  discord: { icon: siDiscord, bg: "#5865f2", fg: white },
  twilio: { icon: siTwilio, bg: "#f22f46", fg: white },
  gmail: { icon: siGmail, bg: white, fg: "#ea4335" },
  gcal: { icon: siGooglecalendar, bg: white, fg: "#4285f4" },
  sendgrid: { icon: siSendgrid, bg: white, fg: "#1a82e2" },
  outlook: { icon: Mail, bg: "#0a64ad", fg: white },
  gdrive: { icon: siGoogledrive, bg: white, fg: "#1fa463" },
  gdocs: { icon: siGoogledocs, bg: white, fg: "#4285f4" },
  onedrive: { icon: Cloud, bg: "#0f6cbd", fg: white },
  notion: { icon: siNotion, bg: white, fg: "#000000" },
  gsheets: { icon: siGooglesheets, bg: white, fg: "#34a853" },
  dropbox: { icon: siDropbox, bg: "#0061ff", fg: white },
  hubspot: { icon: siHubspot, bg: "#ff7a59", fg: white },
  linear: { icon: siLinear, bg: "#222326", fg: white },
  jira: { icon: siJira, bg: "#0052cc", fg: white },
  todoist: { icon: siTodoist, bg: "#e44332", fg: white },
  salesforce: { icon: siSalesforce, bg: "#00a1e0", fg: white },
  github: { icon: siGithub, bg: "#24292f", fg: white },
  supabase: { icon: siSupabase, bg: "#3ecf8e", fg: white },
  openai: { icon: siOpenai, bg: "#202123", fg: white },
  claude: { icon: siClaude, bg: "#d97757", fg: white },
  gemini: { icon: siGooglegemini, bg: white, fg: "#8e75b2" },
  perplexity: { icon: siPerplexity, bg: "#1f2023", fg: "#20b8cd" },
  meta: { icon: siMeta, bg: "#0467df", fg: white },
  notes: { icon: FileText, bg: "#3a3a3d", fg: white },
  youtube: { icon: siYoutube, bg: "#ff0000", fg: white },
  vimeo: { icon: siVimeo, bg: "#1ab7ea", fg: white },
  frameio: { icon: Film, bg: "#5b50f5", fg: white },
  x: { icon: siX, bg: "#000000", fg: white },
  tiktok: { icon: siTiktok, bg: "#000000", fg: white },
  instagram: { icon: siInstagram, bg: ["#f9a03c", "#e1306c", "#7b3fc4"], fg: white },
};

export function BrandLogo({ brand, size = 48 }: { brand: string; size?: number }) {
  const b = BRANDS[brand];
  if (!b) return <View style={{ width: size, height: size, borderRadius: size * 0.29, backgroundColor: "rgba(128,128,128,0.2)" }} />;
  const glyph = size * 0.5, off = (size - glyph) / 2;
  const grad = Array.isArray(b.bg);
  const Icon = b.icon;
  const isPath = "path" in Icon;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {grad ? <Defs><LinearGradient id={`g-${brand}`} x1="0" y1={brand === "instagram" ? "1" : "0"} x2={brand === "instagram" ? "1" : "0"} y2={brand === "instagram" ? "0" : "1"}>{(b.bg as string[]).map((c, i, a) => <Stop key={i} offset={i / (a.length - 1)} stopColor={c} />)}</LinearGradient></Defs> : null}
        <Rect width={size} height={size} rx={size * 0.29} fill={grad ? `url(#g-${brand})` : (b.bg as string)} />
        <Rect x={0.5} y={0.5} width={size - 1} height={size - 1} rx={size * 0.29} fill="none" stroke="rgba(128,128,128,0.18)" strokeWidth={1} />
        {isPath ? <Path d={(Icon as SimpleIcon).path} fill={b.fg} transform={`translate(${off} ${off}) scale(${glyph / 24})`} /> : null}
      </Svg>
      {!isPath ? <View style={{ position: "absolute", left: off, top: off }}>{(() => { const L = Icon as LucideIcon; return <L size={glyph} color={b.fg} strokeWidth={1.8} />; })()}</View> : null}
    </View>
  );
}
