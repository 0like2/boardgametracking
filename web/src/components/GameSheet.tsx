"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  BookOpen,
  CalendarPlus,
  ChevronRight,
  Clock,
  FileText,
  Info,
  PackageOpen,
  Sparkles,
  Users,
} from "lucide-react";

import {
  type Game,
  bestPlayersText,
  coverSrc,
  materialCount,
  playersText,
  timeText,
} from "@/lib/games";
import { usePlays } from "@/lib/collection";
import { PlayLogger } from "./PlayLogger";
import { RequestForm } from "./RequestForm";
import { BoardlifeLink } from "./BoardlifeLink";
import { Sheet } from "./Sheet";

type Mode = "menu" | "meetup" | "play";

export function GameSheet({ game, onClose, initialMode = "menu", origin, children, query }: { game: Game; onClose: () => void; initialMode?: Mode; query?: string; origin?: HTMLImageElement | null; children?: React.ReactNode }) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const { playCount, loaded } = usePlays();
  const count = playCount(game.id);

  const titles: Record<Mode, string> = {
    menu: game.nameKr,
    meetup: `${game.nameKr} 모임 열어주세요`,
    play: `${game.nameKr} 플레이 기록`,
  };

  return (
    <Sheet
      title={titles[mode]} origin={origin}
      onClose={onClose}
      onBack={mode === "menu" ? undefined : () => setMode("menu")}
    >
      {mode === "menu" && (
        <div className="flex flex-col gap-5">
          {/* --- art + blurb --- */}
          <div data-box-front className="relative h-[clamp(148px,26dvh,244px)] w-full overflow-hidden rounded-2xl bg-panel-2">
            <Image
              src={coverSrc(game)}
              alt={game.nameKr}
              fill
              sizes="(max-width: 640px) 100vw, 480px"
              className="object-contain p-3"
            />
          </div>
          {(game.nameEn || game.summary) && (
            <div className="-mt-2">
              {game.nameEn && <p className="text-xs font-bold text-accent">{game.nameEn}</p>}
              {game.summary && <p className="mt-1 line-clamp-3 text-sm leading-snug text-ink-dim">{game.summary}</p>}
            </div>
          )}

          {children}

          {/* --- quick stats --- */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <QuickStat
              icon={<Users size={16} />}
              value={playersText(game)}
              sub={bestPlayersText(game) ? `추천 ${bestPlayersText(game)}` : "—"}
            />
            <QuickStat
              icon={<Clock size={16} />}
              value={timeText(game)}
              sub={game.minAge != null ? `${game.minAge}세 이상` : "—"}
            />
            <QuickStat
              icon={<Info size={16} />}
              value={game.weight != null ? game.weight.toFixed(2) : "—"}
              sub="난이도"
            />
          </div>

          {/* --- actions --- */}
          <div className="flex flex-col gap-2">
            {game.gameType === "머더 미스터리" && (
              <Link href={`/mystery?game=${game.slug}`} className="flex items-center gap-2 rounded-xl border border-ink bg-[#e3dafa] px-4 py-3 font-bold">
                <BookOpen size={18}/> 머미 서재에서 리뷰 보기
              </Link>
            )}
            <Link href={`/rentals?game=${encodeURIComponent(game.slug)}${query?.trim() ? "&q=" + encodeURIComponent(query.trim()) : ""}`} prefetch={false}
              className="flex items-center gap-3 rounded-xl border border-ink bg-rating px-3 py-3 font-bold hover:bg-[#ffec96]">
              <PackageOpen size={18}/> 대여 예약 <ChevronRight size={16} className="ml-auto"/>
            </Link>
            <ActionButton
              onClick={() => setMode("meetup")}
              icon={<CalendarPlus size={18} />}
              label="모임 열어주세요"
              hint="이 게임 하고 싶어요 — 당근모임으로 열어주세요"
              tone="accent"
            />
            <ActionButton
              onClick={() => setMode("play")}
              icon={<Sparkles size={18} />}
              label={loaded && count > 0 ? `플레이 기록 (${count}회)` : "플레이 기록"}
              hint="기록하면 카드를 획득합니다"
            />
            {materialCount(game) > 0 && (
              <Link
                href={`/game/${game.slug}`}
                className="flex items-center gap-3 rounded-xl border border-line bg-panel px-4 py-3 transition-colors hover:bg-panel-2"
              >
                <span className="text-ink-faint">
                  <FileText size={18} />
                </span>
                <span className="min-w-0 flex-1 text-left">
                  <span className="block font-bold">자료 {materialCount(game)}개</span>
                  <span className="block text-xs text-ink-faint">
                    {[...new Set([...game.materials, ...game.boardlifeFiles].map((m) => m.kind))].join(" · ")}
                  </span>
                </span>
                <ChevronRight size={16} className="shrink-0 text-ink-faint" />
              </Link>
            )}
            <Link
              href={`/game/${game.slug}`}
              className="flex items-center gap-3 rounded-xl border border-line bg-panel px-4 py-3 transition-colors hover:bg-panel-2"
            >
              <span className="text-ink-faint">
                <Info size={18} />
              </span>
              <span className="min-w-0 flex-1 text-left font-bold">상세 정보</span>
              <ChevronRight size={16} className="shrink-0 text-ink-faint" />
            </Link>
            <div className="mt-1"><BoardlifeLink query={game.boardlifeUrl || game.nameKr}/></div>
          </div>
        </div>
      )}

      {mode === "meetup" && (
        <>
          <p className="mb-4 rounded-xl bg-panel px-3.5 py-2.5 text-xs leading-relaxed text-ink-dim">
            <strong className="text-ink">{game.nameKr}</strong> 모임을 열어달라는
            요청이 전달됩니다. 인원이 모이면 당근모임에 올리고 연락드릴게요.
            {bestPlayersText(game) && ` (베스트 ${bestPlayersText(game)})`}
          </p>
          <RequestForm
            type="meetup"
            hidden={{ games: game.nameKr, gameSlug: game.slug }}
            submitLabel="모임 열어달라고 요청하기"
            successText="인원이 모이면 당근모임에 올리고 연락드릴게요."
            fields={[{ name: "days", label: "가능한 요일", type: "days" }]}
          />
        </>
      )}

      {mode === "play" && <PlayLogger game={game} onDone={onClose} />}
    </Sheet>
  );
}

function QuickStat({
  icon,
  value,
  sub,
}: {
  icon: React.ReactNode;
  value: string;
  sub: string;
}) {
  return (
    <div className="rounded-xl bg-panel px-2 py-2.5">
      <span className="flex justify-center text-ink-faint">{icon}</span>
      <p className="mt-1 font-bold tnum">{value}</p>
      <p className="text-[11px] text-ink-faint">{sub}</p>
    </div>
  );
}

function ActionButton({
  onClick,
  icon,
  label,
  hint,
  tone,
}: {
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  hint: string;
  tone?: "accent";
}) {
  const toneClass =
    tone === "accent"
      ? "bg-accent text-white hover:opacity-90"
      : "border border-line bg-panel text-ink hover:bg-panel-2";

  const hintClass = tone ? "opacity-75" : "text-ink-faint";

  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-3 rounded-xl px-4 py-3 transition-colors ${toneClass}`}
    >
      <span>{icon}</span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block font-bold">{label}</span>
        <span className={`block text-xs ${hintClass}`}>{hint}</span>
      </span>
      <ChevronRight size={16} className="shrink-0 opacity-60" />
    </button>
  );
}
