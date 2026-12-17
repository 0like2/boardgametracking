"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarRange, Check, PackageCheck, RefreshCw, X } from "lucide-react";

import type { AdminRental, RentalStatus } from "@/lib/rental";

type Filter = RentalStatus | "all";

const LABEL: Record<RentalStatus, string> = {
  pending: "확인 중",
  approved: "대여 확정",
  declined: "거절",
  done: "반납 완료",
};

export function RentalAdmin() {
  const [rentals, setRentals] = useState<AdminRental[]>([]);
  const [filter, setFilter] = useState<Filter>("pending");
  const [loading, setLoading] = useState(true);
  const [stale, setStale] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/rentals/admin", { cache: "no-store" });
      const data = (await response.json()) as { rentals?: AdminRental[]; error?: string };
      if (!response.ok || !data.rentals) throw new Error(data.error || "대여 신청을 불러오지 못했습니다.");
      setRentals(data.rentals);
      setStale(false);
      setMessage("");
    } catch (error) {
      setStale(true);
      setMessage(error instanceof Error ? error.message : "대여 신청을 불러오지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initial = window.setTimeout(() => void refresh(), 0);
    const timer = window.setInterval(() => void refresh(), 15_000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, [refresh]);

  const visible = useMemo(
    () => rentals.filter((row) => filter === "all" || row.status === filter),
    [filter, rentals],
  );

  async function update(row: AdminRental, status: RentalStatus) {
    if (status === "declined" && !window.confirm("이 대여 신청을 거절할까요?")) return;
    setBusy(row.id);
    setMessage("");
    try {
      const response = await fetch("/api/rentals/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: row.id, status }),
      });
      const data = (await response.json()) as { rental?: AdminRental; error?: string };
      if (!response.ok || !data.rental) throw new Error(data.error || "상태를 변경하지 못했습니다.");
      setRentals((current) => current.map((item) => item.id === row.id ? data.rental! : item));
      setStale(false);
      setMessage("변경사항을 저장했습니다.");
    } catch (error) {
      setStale(true);
      setMessage(error instanceof Error ? error.message : "상태를 변경하지 못했습니다.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-black tracking-widest text-accent">OPERATOR</p>
          <h1 className="mt-1 text-3xl font-black">보드게임 대여 관리</h1>
          <p className="mt-2 text-sm text-ink-dim">날짜를 확인한 뒤 확정하고, 돌아온 게임은 반납 완료로 바꿔주세요.</p>
        </div>
        <button type="button" onClick={() => void refresh()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-line bg-panel px-3 py-2 text-sm font-bold disabled:opacity-50">
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} /> 새로고침
        </button>
      </div>

      <p aria-live="polite" className={`mt-4 min-h-5 text-sm ${stale ? "text-weight" : "text-ink-dim"}`}>{message}</p>

      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto" aria-label="대여 상태 필터">
        {(["pending", "approved", "done", "declined", "all"] as Filter[]).map((value) => (
          <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)} className={`shrink-0 rounded-full border px-3 py-1.5 text-sm font-bold ${filter === value ? "border-accent bg-accent text-white" : "border-line bg-panel text-ink-dim"}`}>
            {value === "all" ? "전체" : LABEL[value]} {rentals.filter((row) => value === "all" || row.status === value).length}
          </button>
        ))}
      </div>

      {loading && rentals.length === 0 ? (
        <Empty>대여 신청을 불러오는 중입니다…</Empty>
      ) : stale && rentals.length === 0 ? (
        <Empty>대여 신청을 불러올 수 없습니다. 새로고침해 주세요.</Empty>
      ) : visible.length === 0 ? (
        <Empty>해당하는 대여 신청이 없습니다.</Empty>
      ) : (
        <ul className="mt-5 grid gap-3 md:grid-cols-2">
          {visible.map((row) => (
            <li key={row.id} className="rounded-3xl border border-line bg-panel p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-black">{row.gameName}</h2>
                  <p className="mt-1 text-sm font-bold">{row.name}</p>
                  <p className="break-all text-sm text-ink-dim">{row.contact}</p>
                </div>
                <span className="shrink-0 rounded-full bg-panel-2 px-2.5 py-1 text-[11px] font-black">{LABEL[row.status]}</span>
              </div>
              <p className="mt-4 flex items-center gap-2 rounded-xl bg-panel-2 px-3 py-2 text-sm font-bold"><CalendarRange size={16} /> {row.pickupDate} ~ {row.returnDate}</p>
              {row.note && <p className="mt-3 whitespace-pre-wrap text-sm text-ink-dim">메모 · {row.note}</p>}
              <p className="mt-3 text-xs text-ink-faint">접수 {new Date(row.createdAt).toLocaleString("ko-KR")}</p>

              <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
                {row.status === "pending" && <Action disabled={busy !== null} onClick={() => void update(row, "approved")}><Check size={15} /> 대여 확정</Action>}
                {row.status === "approved" && <Action disabled={busy !== null} onClick={() => void update(row, "done")}><PackageCheck size={15} /> 반납 완료</Action>}
                {(row.status === "pending" || row.status === "approved") && (
                  <button type="button" disabled={busy !== null} onClick={() => void update(row, "declined")} className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-2 text-sm font-bold text-ink-dim disabled:opacity-40"><X size={15} /> 거절</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Action({ children, disabled, onClick }: { children: React.ReactNode; disabled: boolean; onClick: () => void }) {
  return <button type="button" disabled={disabled} onClick={onClick} className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3 py-2 text-sm font-bold text-white disabled:opacity-40">{children}</button>;
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="mt-5 rounded-2xl border border-line bg-panel px-4 py-12 text-center text-sm text-ink-faint">{children}</p>;
}
