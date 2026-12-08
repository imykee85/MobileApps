import { Layers } from "lucide-react-native";
import { Page } from "@/components/Shell";
import { RenderGrid } from "@/components/Grid";
import { Empty, Muted, Spinner } from "@/components/kit";
import { useRenders } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { useTheme } from "@/theme";

export default function Gallery() {
  const t = useTheme();
  const { current } = useSession();
  const { items, loading, error, reload } = useRenders({ projectId: current?.id, limit: 100, enabled: !!current });
  return (
    <Page title="Gallery">
      <Muted>Everything you have generated in {current ? `"${current.name}"` : "this project"}, newest first.</Muted>
      {loading ? <Spinner /> : error ? <Muted>{error}</Muted> : !items.length ? <Empty title="Nothing here yet" body="Images and videos you generate in this project appear here. Renders from all projects are in the Library." icon={<Layers size={30} color={t.muted} />} /> : <RenderGrid items={items} onChanged={reload} />}
    </Page>
  );
}
