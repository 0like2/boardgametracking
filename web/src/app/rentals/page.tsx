import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GameBrowser } from "@/components/GameBrowser";
import { allGameTypes, games } from "@/lib/games";
import { SOCIAL } from "@/lib/site";

export const metadata: Metadata = {
  title: "대여 예약 · 서야모",
  description: "소장 보드게임을 검색하고 확정된 대여 일정을 확인한 뒤 원하는 날짜를 신청하세요.",
};

export default async function RentalsPage({ searchParams }: {
  searchParams: Promise<{ game?: string; q?: string }>;
}) {
  if (!SOCIAL) notFound();
  const { game, q } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 160) : "";
  const initialGame = typeof game === "string" ? games.find(g => g.slug === game) : undefined;
  return <GameBrowser key={JSON.stringify([query, initialGame?.id])} initialQuery={query}
    initialView="rentals" initialGame={initialGame} games={games} gameTypes={allGameTypes()} />;
}
