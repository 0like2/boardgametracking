"use client";

import { gameSearch } from "@/lib/game-search";
import { BoardlifeLink } from "./BoardlifeLink";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, BookOpen, Clock, PencilLine, Search, Star, Users, X } from "lucide-react";
import type { MysteryReview, MysteryReviewAction } from "@/lib/mystery-reviews";

type Title = {
  no: number; series?: string;
  id: string; name: string; english: string; source: string; image: string; slug: string;
  min: number; max: number; players: string; duration: string;
};
type Shelf = { reviews: MysteryReview[]; admin: boolean; preview: boolean };

const chip = "rounded-full border border-ink px-4 py-2 text-sm font-bold aria-pressed:bg-ink aria-pressed:text-white";
const field = "min-w-0 rounded-2xl border border-ink bg-white p-3 text-base";
const colors = ["#ffeaa0", "#c3ebdf", "#ffd0b1", "#e1d9fc"];

async function getShelf() {
  const response = await fetch("/api/mystery-reviews", { cache: "no-store" });
  if (!response.ok) throw new Error("리뷰를 불러오지 못했어요.");
  return await response.json() as Shelf;
}

export function MysteryShelf({ titles, count, initialSlug }: { titles: Title[]; count: number; initialSlug?: string }) {
  const [shelf, setShelf] = useState<Shelf>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [query, setQuery] = useState("");
  const [players, setPlayers] = useState(0);
  const [reviewsOnly, setReviewsOnly] = useState(false);
  const [selected, setSelected] = useState(() => titles.find(t => t.slug === initialSlug));

  useEffect(() => {
    let alive = true;
    getShelf().then(data => { if (alive) setShelf(data); })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [retry]);

  const reviews = new Map(shelf?.reviews.map(r => [r.gameId, r]));
  const counts = Array.from({ length: Math.max(...titles.map(g => g.max)) }, (_, i) => i + 1)
    .filter(n => titles.some(g => g.min <= n && g.max >= n));
  const search = gameSearch(query);
  const shown = titles.filter(g => (!players || (g.min <= players && players <= g.max))
    && (!reviewsOnly || reviews.has(g.id)) && search.candidate(g));
  if (reviewsOnly) shown.sort((a, b) => reviews.get(b.id)!.updatedAt.localeCompare(reviews.get(a.id)!.updatedAt));

  return (
    <section className="mt-9" aria-label="머더 미스터리 소장작과 리뷰">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          <button className={chip} aria-pressed={!reviewsOnly} onClick={() => setReviewsOnly(false)}>소장작 {count}</button>
          <button className={chip} aria-pressed={reviewsOnly} onClick={() => setReviewsOnly(true)}>리뷰 모아보기 {shelf && reviews.size}</button>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <label className="relative min-w-0 flex-1">
            <Search className="absolute top-3.5 left-3.5" size={19}/>
            <input type="search" className={field + " w-full pl-10"} placeholder="작품명, 초성, 보드라이프 주소" aria-label="작품 이름 검색" value={query} onChange={e => setQuery(e.target.value)}/>
          </label>
          <select aria-label="플레이 인원" className={field} value={players} onChange={e => setPlayers(Number(e.target.value))}>
            <option value={0}>모든 인원</option>
            {counts.map(n => <option key={n} value={n}>{n}인</option>)}
          </select>
        </div>
      </div>
      {failed && <p role="alert" className="mt-4 text-sm text-weight">리뷰를 불러오지 못했어요. <button className="underline" onClick={() => { setFailed(false); setRetry(n => n + 1); }}>다시 시도</button></p>}
      {shelf?.preview && <p className="mt-4 text-sm text-ink-dim">운영자 미리보기 · 작품을 눌러 리뷰를 써보세요. 미리보기 글은 서버를 재시작하면 사라져요.</p>}
      {reviewsOnly && !shelf && !failed && <p role="status" className="py-8">리뷰를 읽어오고 있어요…</p>}
      {shown.length === 0 && (!reviewsOnly || shelf) && <div className="my-8 rounded-3xl border border-line bg-white p-8 text-center">
        <BookOpen className="mx-auto mb-4" size={30}/>
        {reviewsOnly && !reviews.size ? "아직 공개된 리뷰가 없어요." : "조건에 맞는 작품이 없어요."}
        {query.trim() && <div className="mt-3"><BoardlifeLink query={query}/></div>}
        <button className="mx-auto mt-3 block font-bold text-accent" onClick={() => { setPlayers(0); setQuery(""); setReviewsOnly(false); }}>모든 소장작 보기</button>
      </div>}
      <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-5 md:grid-cols-3 md:gap-6 lg:grid-cols-4">
        {shown.map(g => {
          if (g.series && !reviewsOnly) {
            const parts = shown.filter(part => part.no === g.no);
            if (parts[0] !== g) return null;
            return <li key={g.no} className="flex flex-col overflow-hidden rounded-[20px] border-2 border-ink bg-white shadow-[0_3px_var(--ink)]">
              <div className="border-b-2 border-ink bg-[#e1d9fc] p-3 sm:p-4">
                <strong className="block text-[15px] sm:text-lg">{g.series}</strong>
                <span className="text-xs font-bold">{g.players} · 작품별 리뷰 보기</span>
              </div>
              {parts.map(part => <button key={part.id} className="flex flex-1 items-center gap-2 border-b border-line p-2 text-left text-sm font-bold last:border-0 hover:bg-panel-2 sm:px-4"
                aria-haspopup="dialog" aria-label={part.name} onClick={() => setSelected(part)}>
                <Image src={part.image} width={48} height={48} className="size-9 object-contain sm:size-12" alt=""/>
                <span>{part.name.split(": ").at(-1)}
                  {reviews.has(part.id) && <span className="block text-xs text-accent">★ {reviews.get(part.id)?.rating}점</span>}
                </span>
                <ArrowUpRight className="ml-auto shrink-0" size={15}/>
              </button>)}
            </li>;
          }
          const review = reviews.get(g.id);
          return <li key={g.id}>
            <button className="group flex h-full w-full flex-col overflow-hidden rounded-[20px] border-2 border-ink bg-white text-left shadow-[0_3px_var(--ink)] transition-transform hover:-translate-y-1" aria-haspopup="dialog" onClick={() => setSelected(g)}>
              <span className="relative block aspect-[1.34] w-full overflow-hidden border-b-2 border-ink" style={{backgroundColor: colors[titles.indexOf(g) % colors.length]}}>
                <Image src={g.image} alt="" fill sizes="(max-width: 767px) 46vw, 260px" className="object-contain p-3 drop-shadow-[3px_4px_2px_#23194140] transition-transform group-hover:-rotate-3 sm:p-5"/>
                {review && <span className="absolute right-2 bottom-2 flex items-center gap-1 rounded-full border border-ink bg-rating px-2 py-1 text-xs font-black"><Star fill="currentColor" size={13}/>{review.rating}점</span>}
              </span>
              <span className="flex flex-1 flex-col gap-2 p-3 sm:p-4">
                <strong className="text-[15px] leading-snug sm:text-lg">{g.name}</strong>
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-ink-dim sm:text-sm">
                  <span className="inline-flex items-center gap-1"><Users size={14}/>{g.players}</span>
                  <span className="inline-flex items-center gap-1"><Clock size={14}/>{g.duration}</span>
                </span>
                {review && <span className="line-clamp-3 text-sm leading-6 text-ink-dim">{review.body}</span>}
                <span className="mt-auto flex items-center gap-1 pt-1 text-xs font-bold text-accent sm:text-sm">
                  {review ? "리뷰 읽기" : shelf?.admin ? "리뷰 쓰기" : "작품 보기"} <ArrowUpRight size={15}/>
                </span>
              </span>
            </button>
          </li>;
        })}
      </ul>
      {selected && <ReviewDialog key={selected.id} game={selected} shelf={shelf} failed={failed}
        review={reviews.get(selected.id)} refresh={async () => setShelf(await getShelf())}
        close={() => {
          setSelected(undefined);
          if (initialSlug) window.history.replaceState(null, "", "/mystery");
        }}/>}
    </section>
  );
}

function ReviewDialog({ game, shelf, failed, review, refresh, close }: {
  game: Title; shelf?: Shelf; failed: boolean; review?: MysteryReview; refresh: () => Promise<void>; close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<{ rating: number; body: string }>();
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const el = dialog.current!;
    const previous = document.body.style.overflow;
    el.showModal();
    document.body.style.overflow = "hidden";
    return () => { el.close(); document.body.style.overflow = previous; };
  }, []);

  async function save(action: MysteryReviewAction) {
    if (sending) return;
    setSending(true);
    setNotice("저장 중…");
    try {
      const response = await fetch("/api/mystery-reviews", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(action),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) { setNotice(result.error || "저장하지 못했어요."); return; }
      await refresh();
      setDraft(undefined);
      setNotice("remove" in action ? "리뷰를 삭제했어요." : shelf?.preview ? "미리보기에 저장했어요." : "리뷰를 공개했어요.");
    } catch {
      setNotice("저장 결과를 확인하지 못했어요. 다시 확인해 주세요.");
    } finally { setSending(false); }
  }

  function dismiss() {
    if (!sending && (!draft || window.confirm("작성 중인 내용을 버리고 닫을까요?"))) close();
  }

  return (
    <dialog className="m-auto max-h-[90dvh] w-[min(92vw,540px)] overflow-y-auto rounded-3xl border-2 border-ink bg-bg text-ink shadow-[0_6px_var(--ink)] backdrop:bg-ink/70"
      ref={dialog} aria-labelledby="case-title" onCancel={e => { e.preventDefault(); dismiss(); }}>
      <div className="flex items-center justify-between bg-[#d8ceff] px-5 py-3 font-bold">
        <span>머미 서재 · 운영자 리뷰</span>
        <button type="button" className="rounded-full bg-white p-2" onClick={dismiss} aria-label="닫기" disabled={sending}><X size={18}/></button>
      </div>
      <div className="p-5 sm:p-7">
        <div className="flex items-center gap-4">
          <Image src={game.image} width={112} height={112} alt="" className="size-24 shrink-0 rounded-lg object-contain sm:size-28"/>
          <div>
            <h2 id="case-title" className="text-lg leading-snug font-black sm:text-xl">{game.name}</h2>
            <p className="mt-2 text-sm text-ink-dim">{game.players} · {game.duration}</p>
            <Link href={`/game/${game.slug}`} className="mt-2 inline-flex items-center text-sm font-bold text-accent hover:underline">게임 상세 <ArrowUpRight size={16}/></Link>
            <div className="mt-2"><BoardlifeLink query={game.source || game.name}/></div>
          </div>
        </div>
        <hr className="my-5 border-line"/>
        {draft && shelf?.admin ? (
          <form onSubmit={e => { e.preventDefault(); void save({ gameId: game.id, ...draft }); }}>
            <fieldset disabled={sending}>
              <legend className="text-sm font-bold">별점 · {draft.rating || "선택해 주세요"}</legend>
              <div className="flex py-1">
                {[1,2,3,4,5].map(n => <label key={n} className="cursor-pointer rounded-lg p-1.5 has-focus-visible:outline-2">
                  <input type="radio" name="rating" required value={n} checked={draft.rating === n} className="sr-only" aria-label={`${n}점`} onChange={() => setDraft({...draft, rating: n})}/>
                  <Star size={29} fill={n <= draft.rating ? "#ffe16a" : "white"}/>
                </label>)}
              </div>
              <label className="block text-sm leading-6 font-bold">스포일러 없는 리뷰
                <textarea required maxLength={600} rows={5} value={draft.body} className={field + " mt-2 block w-full font-normal"} placeholder="범인, 단서, 반전은 비밀로! 분위기와 어떤 모임에 추천하는지 적어주세요." onChange={e => setDraft({...draft, body:e.target.value})}/>
              </label>
              <p className="mt-2 text-right text-xs text-ink-dim">{shelf.preview ? "미리보기 전용" : "저장한 글은 모두에게 공개돼요."} · {draft.body.length}/600</p>
              <div className="mt-4 flex items-center gap-5">
                <button className="club-button disabled:opacity-50" disabled={!draft.rating || !draft.body.trim()}>{shelf.preview ? "미리보기 저장" : "리뷰 공개하기"}</button>
                <button type="button" onClick={() => { setDraft(undefined); setNotice(""); }}>취소</button>
              </div>
            </fieldset>
          </form>
        ) : <>
          {review ? <article>
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1 font-black"><Star fill="#ffe16a" size={20}/> {review.rating} / 5</span>
              <time dateTime={review.updatedAt} className="text-sm text-ink-dim">{new Date(review.updatedAt).toLocaleDateString("ko-KR",{timeZone:"Asia/Seoul"})}</time>
            </div>
            <p className="mt-4 leading-7">{review.body}</p>
          </article> : <p className="text-sm text-ink-dim">{failed ? "리뷰를 불러오지 못했어요." : !shelf ? "리뷰 확인 중…" : "아직 등록된 리뷰가 없어요."}</p>}
          {shelf?.admin && <div className="mt-5 flex items-center gap-5">
            <button type="button" className="club-button" disabled={sending} onClick={() => { setDraft({body: review?.body ?? "", rating: review?.rating ?? 0}); setNotice(""); }}>
              <PencilLine size={17}/>{review ? "리뷰 수정" : "리뷰 쓰기"}
            </button>
            {review && <button type="button" className="text-sm font-bold text-weight" disabled={sending} onClick={() => { if (window.confirm("이 리뷰를 삭제할까요?")) void save({gameId: game.id, remove: true}); }}>삭제</button>}
          </div>}
        </>}
        <p className="mt-3 text-sm font-bold text-accent" role="status">{notice}</p>
      </div>
    </dialog>
  );
}
