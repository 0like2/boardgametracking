"use client";

import { gameSearch } from "@/lib/game-search";
import { BoardlifeLink } from "./BoardlifeLink";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { CalendarRange, CheckCircle2, Search, X } from "lucide-react";

import { RequestForm } from "@/components/RequestForm";
import { coverSrc, type Game } from "@/lib/games";
import type { PublicRental } from "@/lib/rental";

export function RentalBrowser({ games, initialSlug }: { games: Game[]; initialSlug?: string }) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Game | null>(
    games.find((game) => game.slug === initialSlug) ?? null,
  );
  const [rentals, setRentals] = useState<PublicRental[]>([]);
  const [availability, setAvailability] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let current = true;
    void fetch("/api/rentals", { cache: "no-store" })
      .then(async (response) => {
        const data = (await response.json()) as { rentals?: PublicRental[]; error?: string };
        if (!response.ok || !data.rentals) throw new Error(data.error);
        if (current) {
          setRentals(data.rentals);
          setAvailability("ready");
        }
      })
      .catch(() => current && setAvailability("error"));
    return () => {
      current = false;
    };
  }, []);

  useEffect(() => {
    if (!selected) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelected(null);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", close);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", close);
    };
  }, [selected]);

  const visible = useMemo(() => {
    const search = gameSearch(query);
    return games.filter(g => search.matches(g.nameKr, g.nameEn, g.boardlifeUrl));
  }, [games, query]);

  const activeBySlug = useMemo(() => {
    const grouped = new Map<string, PublicRental[]>();
    for (const rental of rentals) {
      grouped.set(rental.gameSlug, [...(grouped.get(rental.gameSlug) ?? []), rental]);
    }
    return grouped;
  }, [rentals]);

  return (
    <section className="mt-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-black">대여 목록</h2>
          <p className="mt-1 text-sm text-ink-dim">게임을 고르면 대여 날짜를 바로 신청할 수 있어요.</p>
        </div>
        <label className="flex min-w-0 items-center gap-2 rounded-2xl border border-line bg-panel px-4 py-3 sm:w-80">
          <Search size={18} className="shrink-0 text-ink-faint" />
          <span className="sr-only">게임 검색</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="게임 이름, 초성, 보드라이프 주소"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-ink-faint"
          />
        </label>
      </div>

      {availability === "error" && (
        <p role="alert" className="mt-4 rounded-2xl border border-weight/30 bg-weight/10 px-4 py-3 text-sm text-weight">
          현재 대여 일정을 확인할 수 없어요. 신청 전에 운영자에게 가능 여부를 확인해 주세요.
        </p>
      )}

      {visible.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-line bg-panel p-8 text-center text-sm text-ink-dim">
          <p role="status" className="mb-3">대여 목록에서 찾지 못했어요. 대여는 소장 게임만 가능해요.</p>
          <BoardlifeLink query={query}/>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {visible.map((game) => {
            const booked = activeBySlug.get(game.slug) ?? [];
            return (
              <button
                type="button"
                key={game.id}
                onClick={() => setSelected(game)}
                className="group overflow-hidden rounded-3xl border border-line bg-panel text-left transition hover:-translate-y-1 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <span className="relative block aspect-[4/3] overflow-hidden bg-panel-2">
                  <Image
                    src={coverSrc(game)}
                    alt=""
                    fill
                    sizes="(max-width: 640px) 50vw, 260px"
                    className="object-contain p-3 transition-transform duration-300 group-hover:scale-105"
                  />
                  <span className={`absolute right-2 top-2 rounded-full px-2 py-1 text-[10px] font-black ${
                    booked.length ? "bg-weight text-white" : "bg-white/90 text-ink"
                  }`}>
                    {availability === "loading" ? "확인 중" : availability === "error" ? "조회 불가" : booked.length ? "일정 있음" : "대여 가능"}
                  </span>
                </span>
                <span className="block p-3 sm:p-4">
                  <strong className="line-clamp-2 block text-sm sm:text-base">{game.nameKr}</strong>
                  <span className="mt-1 block text-xs text-ink-faint">
                    {booked.length ? `확정 일정 ${booked.length}건` : "날짜 선택하기"}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={`${selected.nameKr} 대여 신청`}>
          <div className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-line bg-bg p-5 shadow-2xl sm:rounded-3xl sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-black text-accent">대여 신청</p>
                <h2 className="mt-1 text-2xl font-black">{selected.nameKr}</h2>
              </div>
              <button autoFocus type="button" onClick={() => setSelected(null)} className="rounded-full border border-line bg-panel p-2 text-ink-dim hover:text-ink" aria-label="닫기">
                <X size={18} />
              </button>
            </div>

            <RentalSchedule rows={activeBySlug.get(selected.slug) ?? []} state={availability} />
            <fieldset disabled={availability !== "ready"} className="mt-5 rounded-2xl border border-line bg-panel p-4 sm:p-5 disabled:opacity-60">
              <RequestForm
                type="rental"
                hidden={{ gameSlug: selected.slug }}
                submitLabel="대여 신청하기"
                successText="운영자가 일정과 수령 방법을 확인한 뒤 연락드릴게요."
                fields={[
                  { name: "pickupDate", label: "대여 희망일", type: "date", required: true, half: true },
                  { name: "returnDate", label: "반납 예정일", type: "date", required: true, half: true },
                  { name: "note", label: "메모", type: "textarea", placeholder: "희망 수령 시간이나 참고할 내용을 적어주세요." },
                ]}
              />
            </fieldset>
          </div>
        </div>
      )}
    </section>
  );
}

function RentalSchedule({ rows, state }: { rows: PublicRental[]; state: "loading" | "ready" | "error" }) {
  if (state === "loading") {
    return <p className="mt-4 rounded-2xl bg-panel-2 px-4 py-3 text-sm text-ink-dim">확정된 대여 일정을 확인하고 있어요…</p>;
  }
  if (state === "error") {
    return <p className="mt-4 rounded-2xl bg-weight/10 px-4 py-3 text-sm text-weight">일정 확인 후 신청할 수 있어요. 잠시 후 새로고침해 주세요.</p>;
  }
  if (rows.length === 0) {
    return (
      <p className="mt-4 flex items-center gap-2 rounded-2xl bg-[#dff7eb] px-4 py-3 text-sm font-bold text-ink">
        <CheckCircle2 size={17} /> 현재 확정된 대여 일정이 없어요.
      </p>
    );
  }
  return (
    <div className="mt-4 rounded-2xl border border-line bg-panel-2 px-4 py-3">
      <p className="flex items-center gap-2 text-sm font-bold"><CalendarRange size={17} /> 피해서 신청해 주세요</p>
      <ul className="mt-2 space-y-1 text-sm text-ink-dim">
        {rows.map((row) => <li key={row.id}>{row.pickupDate} ~ {row.returnDate}</li>)}
      </ul>
    </div>
  );
}
