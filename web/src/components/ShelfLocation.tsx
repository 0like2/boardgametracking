"use client";

import { useEffect, useMemo, useState } from "react";
import { MapPin, Pencil } from "lucide-react";
import { SOCIAL } from "@/lib/site";
import { browserSupabase } from "@/lib/supabase-browser";
import type { ShelfLocation } from "@/lib/shelf";
import { shelfLabel } from "@/lib/shelf-order";

type Shelf = { admin: boolean; locations: ShelfLocation[] };

export function useShelf() {
  const [data, setData] = useState<Shelf>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!SOCIAL) return;
    const controller = new AbortController();
    fetch("/api/shelf", { cache: "no-store", signal: controller.signal }).then(async res => {
      if (!res.ok) throw new Error();
      const value: Shelf = await res.json();
      if (!controller.signal.aborted) setData(value);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    // A navigation refresh can retain client state across account changes.
    const auth = process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      ? browserSupabase().auth.onAuthStateChange(event => {
          if (event !== "SIGNED_OUT" && event !== "SIGNED_IN") return;
          controller.abort();
          setData(undefined);
          setFailed(false);
          setAttempt(n => n + 1);
        })
      : undefined;
    return () => {
      controller.abort();
      auth?.data.subscription.unsubscribe();
    };
  }, [attempt]);

  const locations = useMemo(() => new Map(data?.locations.map(x => [x.gameId, x])), [data]);
  function update(gameId: string, location?: ShelfLocation) {
    setData(previous => {
      if (!previous?.admin) return previous;
      const rest = previous.locations.filter(x => x.gameId !== gameId);
      return { ...previous, locations: location ? [...rest, location] : rest };
    });
  }
  return { locations, admin: data?.admin, failed, update, retry: () => { setFailed(false); setAttempt(n => n + 1); } };
}

const field = "mt-1 block w-full min-w-0 rounded-lg border border-ink-faint bg-panel px-2 py-2 text-base font-medium";

export function ShelfSpot({ gameId, shelf }: { gameId: string; shelf: ReturnType<typeof useShelf> }) {
  const location = shelf.locations.get(gameId);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  async function save(next?: ShelfLocation) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/shelf", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next ?? { gameId, remove: true }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) {
        setNotice(result.error || "위치를 저장하지 못했어요.");
        return;
      }
      shelf.update(gameId, next);
      setEditing(false);
      setNotice(next ? "위치를 저장했어요." : "위치만 지웠어요.");
    } catch { setNotice("저장 여부를 확인하지 못했어요. 다시 시도해 주세요."); }
    finally { setBusy(false); }
  }

  if (shelf.failed) return <p role="alert" className="text-sm text-weight">위치를 불러오지 못했어요. <button type="button" className="underline" onClick={shelf.retry}>다시 시도</button></p>;
  if (shelf.admin === undefined) return <p role="status" className="text-sm text-ink-dim">위치 확인 중…</p>;
  return (
    <div className="rounded-2xl border border-ink bg-[#e1f3eb] p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <MapPin size={18} aria-hidden/>
        <div className="flex-1">
          <p className="text-xs font-bold text-ink-dim">보관 위치{location && !location.isPublic && " · 운영자 전용"}</p>
          <strong className="text-base">{location ? shelfLabel(location) : shelf.admin ? "위치 미등록" : "공개된 위치가 없어요"}</strong>
        </div>
        {shelf.admin && !editing && <button type="button" className="inline-flex items-center gap-1 rounded-full border border-ink bg-white px-3 py-2 font-bold"
          onClick={() => { setEditing(true); setNotice(""); }}><Pencil size={14}/>{location ? "수정" : "위치 등록"}</button>}
      </div>
      {editing && shelf.admin && (
        <form className="mt-3" onSubmit={event => {
          event.preventDefault();
          const f = new FormData(event.currentTarget);
          void save({ gameId, bookcase: String(f.get("bookcase")).trim(), row: Number(f.get("row")),
            slot: String(f.get("slot")).trim(), isPublic: f.has("isPublic") });
        }}>
          <fieldset disabled={busy}>
            <div className="grid grid-cols-[1fr_4.5rem_1fr] gap-2 font-bold">
              <label>책장 이름<input className={field} name="bookcase" placeholder="예) A" defaultValue={location?.bookcase} required maxLength={12}/></label>
              <label>단<input className={field} name="row" type="number" min={0} max={30} required defaultValue={location?.row} placeholder="2"/></label>
              <label>칸 (선택)<input className={field} name="slot" placeholder="예) 2번" defaultValue={location?.slot} maxLength={12}/></label>
            </div>
            <p className="mt-2 text-xs text-ink-dim">A는 왼쪽, B는 가운데, C는 오른쪽이에요. 맨 위는 0단, 안쪽은 1단부터, 냉장고 위는 A 4단이에요. 칸에는 1번, 2번처럼 적어주세요. 주소나 연락처는 적지 마세요.</p>
            <label className="my-3 flex items-center gap-2 font-bold"><input type="checkbox" className="size-4 accent-accent" name="isPublic" defaultChecked={location?.isPublic ?? false}/>사이트 방문자에게 이 위치 공개</label>
            <div className="flex flex-wrap items-center gap-3">
              <button className="rounded-xl bg-ink px-4 py-2 font-bold text-white">{busy ? "저장 중…" : "위치 저장"}</button>
              <button type="button" onClick={() => { setEditing(false); setNotice(""); }}>취소</button>
              {location && <button type="button" className="ml-auto text-weight underline" onClick={() => {
                if (window.confirm("이 게임의 보관 위치만 지울까요?")) void save();
              }}>위치 삭제</button>}
            </div>
          </fieldset>
        </form>
      )}
      {notice && <p role="status" className="mt-2 font-bold">{notice}</p>}
    </div>
  );
}
