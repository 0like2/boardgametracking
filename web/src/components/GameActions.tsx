"use client";

import Link from "next/link";
import { useState } from "react";
import { BookOpen, CalendarPlus, PackageOpen, Sparkles } from "lucide-react";

import type { Game } from "@/lib/games";
import { usePlays } from "@/lib/collection";
import { useShelf, ShelfSpot } from "./ShelfLocation";
import { GameSheet } from "./GameSheet";

/** The three primary actions, shown on the game detail page. */
export function GameActions({ game }: { game: Game }) {
  const [mode, setMode] = useState<"meetup" | "play" | null>(null);
  const shelf = useShelf();
  const { playCount, loaded } = usePlays();
  const count = playCount(game.id);

  return (
    <>
      <ShelfSpot gameId={game.id} shelf={shelf}/>
      {game.gameType === "머더 미스터리" && (
        <Link href={`/mystery?game=${game.slug}`} className="flex items-center gap-2 rounded-xl border border-ink bg-[#e3dafa] px-4 py-3 font-bold">
          <BookOpen size={18}/> 머미 서재에서 리뷰 보기
        </Link>
      )}
      <div className="grid grid-cols-3 gap-2">
        <Link href={`/rentals?game=${encodeURIComponent(game.slug)}`} prefetch={false}
          className="flex flex-col items-center gap-1.5 rounded-xl bg-rating px-3 py-3 text-xs font-bold text-black transition-opacity hover:opacity-90"
        >
          <PackageOpen size={20} /> 대여 예약
        </Link>
        <button
          onClick={() => setMode("meetup")}
          className="flex flex-col items-center gap-1.5 rounded-xl bg-accent px-3 py-3 text-xs font-bold text-white transition-opacity hover:opacity-90"
        >
          <CalendarPlus size={20} /> 모임 열어주세요
        </button>
        <button
          onClick={() => setMode("play")}
          className="flex flex-col items-center gap-1.5 rounded-xl border border-line bg-panel px-3 py-3 text-xs font-bold text-ink transition-colors hover:bg-panel-2"
        >
          <Sparkles size={20} />
          {loaded && count > 0 ? `${count}회 기록됨` : "플레이 기록"}
        </button>
      </div>

      {mode && <GameSheet game={game} initialMode={mode} onClose={() => setMode(null)} />}
    </>
  );
}
