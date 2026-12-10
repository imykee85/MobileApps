import { SvgXml } from "react-native-svg";
import { LOGO_XML } from "@/components/logo-xml";
import { useTheme } from "@/theme";

// The logo with no background, like the website's header mark.
export function LogoMark({ size = 48 }: { size?: number }) {
  const t = useTheme();
  return <SvgXml xml={LOGO_XML.replace(/__FG__/g, t.fg)} width={size} height={size} />;
}
