import { getPersistenceMode, listPlayers } from "@/lib/db";
import PlayerManager from "@/components/PlayerManager";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const players = await listPlayers();
  const persistenceMode = getPersistenceMode();

  return (
    <PlayerManager
      initialPlayers={players}
      initialPersistenceMode={persistenceMode}
    />
  );
}
