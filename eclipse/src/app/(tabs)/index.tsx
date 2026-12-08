import { useAuth, useUser } from "@clerk/expo";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { Body, Button, Screen, Title } from "@/components/ui";
import { ApiError, useApi } from "@/lib/api";

type Credits = { balance: number; subscribed: boolean; freeImages: number };

// Proves the whole chain: Clerk sign-in, then a signed call to the Eclipse server (GET /api/credits). The dashboard comes next.
export default function Home() {
  const { user } = useUser();
  const { signOut } = useAuth();
  const api = useApi();
  const [credits, setCredits] = useState<Credits | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get<Credits>("/api/credits").then(setCredits).catch((e: unknown) => setError(e instanceof ApiError ? `${e.message} (${e.status})` : "Could not reach Eclipse."));
  }, [api]);

  return (
    <Screen>
      <Title>Home</Title>
      <Body muted>{user?.primaryEmailAddress?.emailAddress ?? ""}</Body>
      {credits ? (
        <View style={{ gap: 6 }}>
          <Body>Credits: {Math.round(credits.balance / 10).toLocaleString("en-US")}</Body>
          {credits.freeImages > 0 ? <Body muted>{credits.freeImages} free image generations left</Body> : null}
        </View>
      ) : error ? <Body danger>{error}</Body> : <Body muted>Loading your credits...</Body>}
      <Button label="Log out" secondary onPress={() => signOut()} />
    </Screen>
  );
}
