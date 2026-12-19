"use client";

import Image from "next/image";
import { CalendarDays, ChevronRight } from "lucide-react";
import { coverSrc, playersText, timeText, type Game } from "@/lib/games";
import { RentalRequest, useRentals } from "./RentalRequest";
import { Sheet } from "./Sheet";

type Props = {
  games: Game[];
  selected?: Game;
  onSelect: (game: Game | undefined) => void;
};

export function RentalBrowser({ games, selected, onSelect }: Props) {
  const { bySlug, state } = useRentals();
  return <>
    {state === "error" && <p role="alert" className="mb-3 rounded-xl bg-weight/10 px-4 py-3 text-sm text-weight">
      대여 일정을 불러오지 못했어요. 새로고침한 뒤 다시 시도해 주세요.
    </p>}
    <ul aria-label="대여 예약 목록" className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {games.map(game => {
        const booked = bySlug.get(game.slug) ?? [];
        const first = booked[0];
        const status = state === "loading" ? "확인 중" : state === "error" ? "조회 불가" :
          first ? `확정 일정 ${booked.length}건` : "대여 가능";
        return <li key={game.id} className="min-w-0">
          <button type="button" aria-haspopup="dialog" onClick={() => onSelect(game)} title={game.nameKr}
            className="group flex h-full w-full flex-col overflow-hidden rounded-3xl border border-line bg-panel text-left transition hover:shadow-lg motion-safe:hover:-translate-y-1">
            <span className="relative block aspect-[4/3] w-full overflow-hidden bg-panel-2">
              <Image src={coverSrc(game)} alt="" fill sizes="(max-width:639px) 50vw, (max-width:1023px) 33vw, 280px"
                className="object-contain p-3 transition-transform duration-300 motion-safe:group-hover:scale-105"/>
              <span className={`absolute top-2 right-2 rounded-full px-2.5 py-1 text-[11px] font-black shadow-sm ${first ? "bg-weight text-white" : "bg-white/95 text-ink"}`}>
                {status}
              </span>
            </span>
            <span className="flex w-full flex-1 flex-col p-3 sm:p-4">
              <strong className="line-clamp-2 text-sm leading-snug font-black sm:text-base">{game.nameKr}</strong>
              <span className="mt-1 mb-3 text-xs text-ink-dim">{playersText(game)} · {timeText(game)}</span>
              <span className="mt-auto flex items-center gap-1.5 border-t border-line pt-2.5 text-xs font-bold text-accent sm:text-sm">
                <CalendarDays size={15} className="shrink-0"/>
                {first ? "일정 보기" : state === "ready" ? "날짜 선택하기" : "일정 확인"}
                <ChevronRight size={15} className="ml-auto shrink-0"/>
              </span>
              {first && <span className="mt-1 text-[11px] font-medium text-ink-dim sm:text-xs">
                <time dateTime={first.pickupDate}>{first.pickupDate}</time> ~ <time dateTime={first.returnDate}>{first.returnDate}</time>
              </span>}
            </span>
          </button>
        </li>;
      })}
    </ul>
    {selected && <Sheet title={selected.nameKr + " 대여 예약"} onClose={() => onSelect(undefined)}>
      <div className="flex items-center gap-3">
        <Image src={coverSrc(selected)} alt="" width={58} height={58} className="size-14 object-contain"/>
        <p className="text-sm font-bold">{playersText(selected)} · {timeText(selected)}</p>
      </div>
      <RentalRequest game={selected} rows={bySlug.get(selected.slug) ?? []} state={state} />
    </Sheet>}
  </>;
}
