import "./room.css";
import { GameBrowser } from "@/components/GameBrowser";
import { allGameTypes, games } from "@/lib/games";
import { SOCIAL } from "@/lib/site";

export default async function GamesPage({ searchParams }: { searchParams?: Promise<{ q?: string; view?: string }> }) {
  const params = await searchParams;
  const view = SOCIAL && params?.view !== "cards" ? "shelf" : "cards";
  const query = typeof params?.q === "string" ? params.q.trim().slice(0, 160) : "";
  return <GameBrowser key={view + query} initialView={view} initialQuery={query} games={games} gameTypes={allGameTypes()}/>;
}
