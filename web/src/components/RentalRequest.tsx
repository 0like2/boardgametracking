"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarRange, CheckCircle2 } from "lucide-react";

import { type Game } from "@/lib/games";
import { rentalsByGame, type PublicRental } from "@/lib/rental";
import { RequestForm } from "./RequestForm";

export type RentalAvailability = "loading" | "ready" | "error";

export function useRentals() {
  const [rentals, setRentals] = useState<PublicRental[]>([]);
  const [state, setState] = useState<RentalAvailability>("loading");

  useEffect(() => {
    let current = true;
    void fetch("/api/rentals", { cache: "no-store" })
      .then(async (response) => {
        const data = (await response.json()) as { rentals?: PublicRental[]; error?: string };
        if (!response.ok || !data.rentals) throw new Error(data.error);
        if (current) {
          setRentals(data.rentals);
          setState("ready");
        }
      })
      .catch(() => current && setState("error"));
    return () => { current = false; };
  }, []);

  const bySlug = useMemo(() => rentalsByGame(rentals), [rentals]);
  return { bySlug, state };
}

export function RentalRequest({ game, rows, state }: { game: Game; rows: PublicRental[]; state: RentalAvailability }) {
  return <>
    <RentalSchedule rows={rows} state={state} />
    <fieldset disabled={state !== "ready"} className="mt-5 rounded-2xl border border-line bg-panel p-4 sm:p-5 disabled:opacity-60">
      <RequestForm
        type="rental"
        hidden={{ gameSlug: game.slug }}
        submitLabel="대여 신청하기"
        successText="운영자가 일정과 수령 방법을 확인한 뒤 연락드릴게요."
        fields={[
          { name: "pickupDate", label: "대여 희망일", type: "date", required: true, half: true },
          { name: "returnDate", label: "반납 예정일", type: "date", required: true, half: true },
          { name: "note", label: "메모", type: "textarea", placeholder: "희망 수령 시간이나 참고할 내용을 적어주세요." },
        ]}
      />
    </fieldset>
  </>;
}

function RentalSchedule({ rows, state }: { rows: PublicRental[]; state: RentalAvailability }) {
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
