import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/AppText";
import { Page } from "@/components/Shell";
import { WebPage } from "@/components/WebPage";
import { Spinner } from "@/components/kit";
import { errText, useApi } from "@/lib/api";
import { useTheme } from "@/theme";

// One of the person's own mini tools, as on the website (MiniToolView): a browser tool runs in a locked-down frame with its own content security policy
// (no access to Eclipse, no network unless approved). The page and its policy come from the same address the website frame uses.
type Tool = { id: string; name: string; description: string; kind: string };

export default function MiniTool() {
  const t = useTheme();
  const api = useApi();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [tool, setTool] = useState<Tool | null | undefined>(undefined);
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const r = await api.get<{ tool: Tool }>(`/api/core/tools/${encodeURIComponent(id)}`);
        if (!live) return;
        setTool(r.tool);
        if (r.tool.kind !== "browser") return;
        const src = await api.authSource(`/api/core/tools/${encodeURIComponent(id)}/frame`);
        const res = await fetch(src.uri, { headers: src.headers as Record<string, string> });
        if (!res.ok) throw new Error("This tool could not be opened.");
        const page = await res.text();
        const csp = res.headers.get("Content-Security-Policy");
        // The same policy the website sends with the frame, carried into the page itself.
        const meta = csp ? `<meta http-equiv="Content-Security-Policy" content="${csp.replace(/"/g, "&quot;")}">` : "";
        if (live) setHtml(/<head[^>]*>/i.test(page) ? page.replace(/<head([^>]*)>/i, `<head$1>${meta}`) : `${meta}${page}`);
      } catch (e) { if (live) setError(errText(e, "This tool could not be opened.")); }
    })();
    return () => { live = false; };
  }, [api, id]);

  return (
    <Page title={tool?.name ?? "Tool"} back scroll={false} pad={false}>
      {tool === undefined || (tool?.kind === "browser" && html === null && !error) ? <Spinner /> : null}
      {error ? <Text style={{ color: t.danger, fontSize: 15, padding: 18 }}>{error}</Text> : null}
      {tool === null ? <Text style={{ color: t.muted, fontSize: 15, padding: 18 }}>This tool was not found.</Text> : null}
      {tool && tool.kind !== "browser" ? (
        <Text style={{ color: t.muted, fontSize: 15, lineHeight: 22, padding: 18 }}>This tool runs on a cloud computer and is not available on iPhone yet. Open it on the website.</Text>
      ) : null}
      {html !== null ? (
        <View style={{ flex: 1, backgroundColor: t.bg }}>
          <WebPage source={{ html, baseUrl: "about:blank" }} incognito style={{ flex: 1, backgroundColor: t.bg }} />
        </View>
      ) : null}
    </Page>
  );
}
